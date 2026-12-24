import logging
import time
from pathlib import Path

from google import genai
from google.genai import types
from google.genai.errors import APIError

from app.core.config import settings
from app.schemas.clip import VideoAnalysisResult

logger = logging.getLogger(__name__)


def analyze_video_for_clips(
    video_path: Path,
    language: str = "fa",
    max_clips: int = 3,
) -> VideoAnalysisResult:
    """ویدیو را در Gemini Files API آپلود کرده و لحظات وایرال + زیرنویس را استخراج می‌کند."""
    client = genai.Client(api_key=settings.gemini_api_key)
    uploaded_file = None

    lang_instruction = (
        "خروجی عنوان، دلیل و متن زیرنویس‌ها به زبان فارسی معیار با رعایت نیم‌فاصله باشد."
        if language == "fa"
        else "Output titles, reasons, and subtitles in crisp, natural English."
    )

    prompt = f"""
    You are a viral short-form video editor (like Miqla/OpusClip).
    Watch and listen to this video carefully. Find the top {max_clips} most engaging,
    high-retention moments (each 15 to 55 seconds long) suitable for YouTube Shorts / Reels.

    For each clip:
    1. Provide exact start_sec and end_sec in the original video.
    2. Give a virality_score (1-100) and a brief reason.
    3. Generate accurate, punchy subtitle segments with timestamps RELATIVE to the clip's start (starting from 0.0).
    4. {lang_instruction}
    """

    try:
        logger.info("Uploading video to Gemini Files API: %s", video_path.name)
        uploaded_file = client.files.upload(file=str(video_path))

        while uploaded_file.state.name == "PROCESSING":
            time.sleep(3)
            uploaded_file = client.files.get(name=uploaded_file.name)

        if uploaded_file.state.name == "FAILED":
            raise RuntimeError("پردازش ویدیو در Gemini Files API با خطا مواجه شد.")

        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=[uploaded_file, prompt],
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                response_schema=VideoAnalysisResult,
                temperature=0.3,
            ),
        )
        return VideoAnalysisResult.model_validate_json(response.text)

    except APIError as exc:
        logger.error("Gemini API error: %s", exc)
        raise RuntimeError(f"خطای Gemini API: {exc.message}") from exc
    finally:
        if uploaded_file is not None:
            try:
                client.files.delete(name=uploaded_file.name)
            except Exception as cleanup_err:
                logger.warning("Failed to delete remote file: %s", cleanup_err)
