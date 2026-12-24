import logging
from pathlib import Path

from app.core.config import settings
from app.schemas.clip import (
    JobStatus,
    ProcessRequest,
    RenderedClip,
    SubtitleStyle,
    ViralClipPlan,
)
from app.services.gemini_service import analyze_video_for_clips
from app.services.job_store import JobRecord
from app.services.video_service import download_youtube_video, render_vertical_clip

logger = logging.getLogger(__name__)


def run_analysis_pipeline(
    job: JobRecord,
    video_path: Path,
    job_dir: Path,
    language: str,
    max_clips: int,
) -> None:
    """مرحله ۱: تحلیل ویدیو با Gemini و آماده‌سازی پیش‌نویس برای ویرایش."""
    try:
        job.status = JobStatus.ANALYZING
        analysis = analyze_video_for_clips(video_path, language, max_clips)
        job.video_path = video_path
        job.job_dir = job_dir
        job.language = language
        job.draft_clips = analysis.clips
        job.status = JobStatus.AWAITING_REVIEW
    except Exception as exc:
        logger.exception("Analysis failed for job %s", job.job_id)
        job.status = JobStatus.FAILED
        job.error = str(exc)


def run_youtube_pipeline(job: JobRecord, req: ProcessRequest) -> None:
    """دانلود از یوتیوب و سپس اجرای تحلیل."""
    job_dir = settings.output_dir / job.job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    try:
        job.status = JobStatus.DOWNLOADING
        video_path = download_youtube_video(str(req.youtube_url), job_dir)
    except Exception as exc:
        logger.exception("Download failed for job %s", job.job_id)
        job.status = JobStatus.FAILED
        job.error = str(exc)
        return

    run_analysis_pipeline(job, video_path, job_dir, req.language, req.max_clips)


def run_render_pipeline(
    job: JobRecord,
    edited_clips: list[ViralClipPlan],
    style: SubtitleStyle | None = None,
) -> None:
    """مرحله ۲: رندر نهایی کلیپ‌ها با زیرنویس و استایل ویرایش‌شده."""
    if not job.video_path or not job.job_dir:
        job.status = JobStatus.FAILED
        job.error = "فایل ویدیوی منبع یافت نشد."
        return

    try:
        job.status = JobStatus.RENDERING
        rendered: list[RenderedClip] = []
        for idx, clip in enumerate(edited_clips, start=1):
            out_file = render_vertical_clip(
                job.video_path,
                clip,
                job.job_dir,
                idx,
                job.language,
                style=style,
            )
            rendered.append(
                RenderedClip(
                    title=clip.title,
                    virality_score=clip.virality_score,
                    reason=clip.reason,
                    video_url=f"/outputs/{job.job_id}/{out_file.name}",
                )
            )
        job.clips = rendered
        job.status = JobStatus.COMPLETED
    except Exception as exc:
        logger.exception("Rendering failed for job %s", job.job_id)
        job.status = JobStatus.FAILED
        job.error = str(exc)
