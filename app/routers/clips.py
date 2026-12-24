from typing import Literal
from fastapi import APIRouter, BackgroundTasks, File, Form, HTTPException, UploadFile

from app.core.config import settings
from app.schemas.clip import JobStatus, JobStatusResponse, ProcessRequest, RenderRequest
from app.services.job_store import job_store
from app.services.pipeline_service import (
    run_analysis_pipeline,
    run_render_pipeline,
    run_youtube_pipeline,
)
from app.services.storage_service import save_uploaded_video

router = APIRouter(prefix="/api", tags=["clips"])


@router.post("/process", status_code=202)
def start_youtube_processing(
    req: ProcessRequest,
    bg: BackgroundTasks,
) -> dict[str, str]:
    job = job_store.create()
    bg.add_task(run_youtube_pipeline, job, req)
    return {"job_id": job.job_id}


@router.post("/upload", status_code=202)
def start_upload_processing(
    bg: BackgroundTasks,
    file: UploadFile = File(...),
    language: Literal["fa", "en"] = Form("fa"),
    max_clips: int = Form(3, ge=1, le=5),
) -> dict[str, str]:
    job = job_store.create()
    job_dir = settings.output_dir / job.job_id
    video_path = save_uploaded_video(file, job_dir)
    bg.add_task(run_analysis_pipeline, job, video_path, job_dir, language, max_clips)
    return {"job_id": job.job_id}


@router.post("/jobs/{job_id}/render", status_code=202)
def confirm_and_render(
    job_id: str,
    req: RenderRequest,
    bg: BackgroundTasks,
) -> dict[str, str]:
    job = job_store.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="تسک مورد نظر پیدا نشد.")
    if job.status != JobStatus.AWAITING_REVIEW:
        raise HTTPException(status_code=400, detail="این تسک در وضعیت انتظار برای ویرایش نیست.")
    if not req.clips:
        raise HTTPException(status_code=400, detail="حداقل یک کلیپ برای رندر لازم است.")

    job.draft_clips = req.clips
    bg.add_task(run_render_pipeline, job, req.clips, req.style)
    return {"status": "rendering_started"}


@router.get("/jobs/{job_id}", response_model=JobStatusResponse)
def get_job_status(job_id: str) -> JobStatusResponse:
    job = job_store.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail="تسک مورد نظر پیدا نشد.")
    return job.to_response()
