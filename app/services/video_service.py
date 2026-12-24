import logging
import subprocess
from pathlib import Path

import cv2
import mediapipe as mp
import yt_dlp

from app.core.config import settings
from app.schemas.clip import SubtitleSegment, SubtitleStyle, ViralClipPlan

logger = logging.getLogger(__name__)

# نگاشت موقعیت عمودی به (Alignment, MarginV) با رعایت Safe Zone شورتس و ریلز
POSITION_MAP: dict[str, tuple[int, int]] = {
    "bottom": (2, 380),
    "middle": (5, 0),
    "top": (8, 220),
}


def download_youtube_video(url: str, target_dir: Path) -> Path:
    """دانلود ویدیو با بهترین کیفیت MP4 تا حداکثر 1080p."""
    output_template = str(target_dir / "source.%(ext)s")
    ydl_opts = {
        "format": "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
        "outtmpl": output_template,
        "merge_output_format": "mp4",
        "quiet": True,
    }
    with yt_dlp.YoutubeDL(ydl_opts) as ydl:
        ydl.download([url])

    video_path = target_dir / "source.mp4"
    if not video_path.exists():
        raise FileNotFoundError("دانلود ویدیو ناموفق بود.")
    return video_path


def _format_ass_time(seconds: float) -> str:
    hrs = int(seconds // 3600)
    mins = int((seconds % 3600) // 60)
    secs = int(seconds % 60)
    centis = int((seconds - int(seconds)) * 100)
    return f"{hrs}:{mins:02d}:{secs:02d}.{centis:02d}"


def _hex_to_ass_color(hex_color: str) -> str:
    """تبدیل رنگ استاندارد #RRGGBB به فرمت معکوس ASS (&H00BBGGRR)."""
    clean = hex_color.lstrip("#")
    r, g, b = clean[0:2], clean[2:4], clean[4:6]
    return f"&H00{b}{g}{r}".upper()


def create_ass_subtitle(
    subtitles: list[SubtitleSegment],
    ass_path: Path,
    language: str = "fa",
    style: SubtitleStyle | None = None,
) -> None:
    """ساخت فایل زیرنویس ASS با رنگ، سایز، موقعیت عمودی و پشتیبانی کامل از فارسی راست‌چین."""
    cfg = style or SubtitleStyle()
    font_name = "Vazirmatn" if language == "fa" else "Arial"
    primary_ass_color = _hex_to_ass_color(cfg.primary_color)
    alignment, margin_v = POSITION_MAP.get(cfg.vertical_position, (2, 380))

    header = f"""[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
WrapStyle: 2

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{font_name},{cfg.font_size},{primary_ass_color},&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,5,2,{alignment},80,80,{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines = [header]
    for seg in subtitles:
        start = _format_ass_time(max(0.0, seg.start_sec))
        end = _format_ass_time(max(seg.start_sec + 0.5, seg.end_sec))
        clean_text = seg.text.replace("\n", "\\N")
        if language == "fa":
            clean_text = f"\u202b{clean_text}\u202c"
        lines.append(f"Dialogue: 0,{start},{end},Default,,0,0,0,,{clean_text}\n")

    ass_path.write_text("".join(lines), encoding="utf-8")


def _auto_reframe_segment(
    source_video: Path,
    start_sec: float,
    end_sec: float,
    temp_video_path: Path,
    detect_every_n_frames: int = 5,
    smoothing_alpha: float = 0.12,
) -> bool:
    """برش هوشمند ۹:۱۶ با تعقیب چهره گوینده (MediaPipe + OpenCV)."""
    cap = cv2.VideoCapture(str(source_video))
    if not cap.isOpened():
        logger.warning("OpenCV could not open video: %s", source_video)
        return False

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

    crop_w = int(height * 9 / 16)
    if crop_w >= width:
        cap.release()
        return False

    start_frame = max(0, int(start_sec * fps))
    end_frame = int(end_sec * fps)
    cap.set(cv2.CAP_PROP_POS_FRAMES, start_frame)

    fourcc = cv2.VideoWriter_fourcc(*"mp4v")
    writer = cv2.VideoWriter(str(temp_video_path), fourcc, fps, (1080, 1920))

    target_center_x = width / 2.0
    smoothed_center_x = width / 2.0
    max_x1 = width - crop_w

    mp_face_detection = mp.solutions.face_detection
    try:
        with mp_face_detection.FaceDetection(
            model_selection=1,
            min_detection_confidence=0.5,
        ) as face_detector:
            current_frame = start_frame
            while current_frame < end_frame:
                ret, frame = cap.read()
                if not ret:
                    break

                if (current_frame - start_frame) % detect_every_n_frames == 0:
                    rgb_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                    results = face_detector.process(rgb_frame)

                    if results.detections:
                        largest_face = max(
                            results.detections,
                            key=lambda d: (
                                d.location_data.relative_bounding_box.width
                                * d.location_data.relative_bounding_box.height
                            ),
                        )
                        bbox = largest_face.location_data.relative_bounding_box
                        face_center_rel = bbox.xmin + (bbox.width / 2.0)
                        target_center_x = face_center_rel * width

                smoothed_center_x = (
                    smoothing_alpha * target_center_x
                    + (1.0 - smoothing_alpha) * smoothed_center_x
                )

                x1 = int(smoothed_center_x - (crop_w / 2.0))
                x1 = max(0, min(x1, max_x1))
                x2 = x1 + crop_w

                cropped = frame[:, x1:x2]
                resized = cv2.resize(cropped, (1080, 1920), interpolation=cv2.INTER_AREA)
                writer.write(resized)
                current_frame += 1

        return temp_video_path.exists() and temp_video_path.stat().st_size > 0
    except Exception as exc:
        logger.warning("Auto-reframe failed, falling back to center crop: %s", exc)
        return False
    finally:
        cap.release()
        writer.release()


def render_vertical_clip(
    source_video: Path,
    clip: ViralClipPlan,
    output_dir: Path,
    clip_index: int,
    language: str = "fa",
    enable_auto_reframe: bool = True,
    style: SubtitleStyle | None = None,
) -> Path:
    """برش ویدیو، تعقیب هوشمند چهره (Auto Reframe) و چسباندن صدا + زیرنویس ASS."""
    ass_filename = f"clip_{clip_index}.ass"
    out_filename = f"clip_{clip_index}.mp4"
    temp_filename = f"temp_reframed_{clip_index}.mp4"

    ass_path = output_dir / ass_filename
    out_path = output_dir / out_filename
    temp_video_path = output_dir / temp_filename

    create_ass_subtitle(clip.subtitles, ass_path, language=language, style=style)
    fonts_dir = settings.fonts_dir.resolve().as_posix()

    reframed_ok = False
    if enable_auto_reframe:
        reframed_ok = _auto_reframe_segment(
            source_video=source_video,
            start_sec=clip.start_sec,
            end_sec=clip.end_sec,
            temp_video_path=temp_video_path,
        )

    try:
        if reframed_ok:
            cmd = [
                "ffmpeg",
                "-y",
                "-i", temp_filename,
                "-ss", str(clip.start_sec),
                "-to", str(clip.end_sec),
                "-i", str(source_video.resolve()),
                "-map", "0:v:0",
                "-map", "1:a:0?",
                "-vf", f"ass={ass_filename}:fontsdir='{fonts_dir}'",
                "-c:v", "libx264",
                "-preset", "fast",
                "-crf", "23",
                "-c:a", "aac",
                "-b:a", "128k",
                "-shortest",
                out_filename,
            ]
        else:
            vf_filter = (
                f"crop=ih*9/16:ih,scale=1080:1920,"
                f"ass={ass_filename}:fontsdir='{fonts_dir}'"
            )
            cmd = [
                "ffmpeg",
                "-y",
                "-ss", str(clip.start_sec),
                "-to", str(clip.end_sec),
                "-i", str(source_video.resolve()),
                "-vf", vf_filter,
                "-c:v", "libx264",
                "-preset", "fast",
                "-crf", "23",
                "-c:a", "aac",
                "-b:a", "128k",
                out_filename,
            ]

        subprocess.run(cmd, cwd=output_dir, check=True, capture_output=True)
        return out_path
    finally:
        temp_video_path.unlink(missing_ok=True)
