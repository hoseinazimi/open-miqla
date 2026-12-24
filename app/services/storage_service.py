from pathlib import Path
from fastapi import HTTPException, UploadFile

from app.core.config import settings


def save_uploaded_video(file: UploadFile, job_dir: Path) -> Path:
    """اعتبارسنجی پسوند و ذخیره تکه‌تکه فایل بدون اشغال رم."""
    suffix = Path(file.filename or "").suffix.lower()
    if suffix not in settings.allowed_video_extensions:
        raise HTTPException(
            status_code=400,
            detail="فرمت فایل مجاز نیست. فرمت‌های مجاز: MP4, MOV, MKV, WEBM.",
        )

    job_dir.mkdir(parents=True, exist_ok=True)
    destination = job_dir / f"source{suffix}"
    total_bytes = 0

    try:
        with destination.open("wb") as buffer:
            while chunk := file.file.read(settings.upload_chunk_size_bytes):
                total_bytes += len(chunk)
                if total_bytes > settings.max_upload_size_bytes:
                    buffer.close()
                    destination.unlink(missing_ok=True)
                    raise HTTPException(
                        status_code=413,
                        detail=f"حجم فایل بیش از {settings.max_upload_size_mb} مگابایت است.",
                    )
                buffer.write(chunk)
    finally:
        file.file.close()

    return destination
