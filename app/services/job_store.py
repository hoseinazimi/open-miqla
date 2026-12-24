from dataclasses import dataclass, field
from pathlib import Path
import uuid

from app.schemas.clip import JobStatus, JobStatusResponse, RenderedClip, ViralClipPlan


@dataclass
class JobRecord:
    job_id: str
    status: JobStatus = JobStatus.QUEUED
    video_path: Path | None = None
    job_dir: Path | None = None
    language: str = "fa"
    draft_clips: list[ViralClipPlan] = field(default_factory=list)
    clips: list[RenderedClip] = field(default_factory=list)
    error: str | None = None

    def to_response(self) -> JobStatusResponse:
        return JobStatusResponse(
            status=self.status,
            draft_clips=self.draft_clips,
            clips=self.clips,
            error=self.error,
        )


class InMemoryJobStore:
    """مخزن وضعیت تسک‌ها (به‌راحتی قابل جایگزینی با Redis یا SQLite)."""

    def __init__(self) -> None:
        self._jobs: dict[str, JobRecord] = {}

    def create(self) -> JobRecord:
        job_id = uuid.uuid4().hex[:10]
        record = JobRecord(job_id=job_id)
        self._jobs[job_id] = record
        return record

    def get(self, job_id: str) -> JobRecord | None:
        return self._jobs.get(job_id)


job_store = InMemoryJobStore()
