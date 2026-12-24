from enum import StrEnum
from typing import Literal
from pydantic import BaseModel, Field, HttpUrl


class JobStatus(StrEnum):
    QUEUED = "queued"
    DOWNLOADING = "downloading"
    ANALYZING = "analyzing_with_gemini"
    AWAITING_REVIEW = "awaiting_review"
    RENDERING = "rendering_clips"
    COMPLETED = "completed"
    FAILED = "failed"


class SubtitleSegment(BaseModel):
    start_sec: float = Field(..., description="زمان شروع زیرنویس نسبت به ابتدای کلیپ (ثانیه)")
    end_sec: float = Field(..., description="زمان پایان زیرنویس نسبت به ابتدای کلیپ (ثانیه)")
    text: str = Field(..., description="متن کوتاه زیرنویس (حداکثر ۵ تا ۷ کلمه)")


class ViralClipPlan(BaseModel):
    title: str = Field(..., description="عنوان جذاب و کلیکی برای کلیپ")
    start_sec: float = Field(..., description="زمان شروع کلیپ در ویدیوی اصلی (ثانیه)")
    end_sec: float = Field(..., description="زمان پایان کلیپ در ویدیوی اصلی (ثانیه)")
    virality_score: int = Field(..., ge=1, le=100, description="امتیاز وایرال شدن از ۱ تا ۱۰۰")
    reason: str = Field(..., description="دلیل جذابیت و قلاب این بخش")
    subtitles: list[SubtitleSegment]


class VideoAnalysisResult(BaseModel):
    clips: list[ViralClipPlan]


class ProcessRequest(BaseModel):
    youtube_url: HttpUrl
    language: Literal["fa", "en"] = "fa"
    max_clips: int = Field(default=3, ge=1, le=5)


class SubtitleStyle(BaseModel):
    primary_color: str = Field(
        default="#FFFF00",
        pattern=r"^#[0-9A-Fa-f]{6}$",
        description="رنگ متن زیرنویس در فرمت Hex",
    )
    font_size: int = Field(default=72, ge=40, le=110)
    vertical_position: Literal["bottom", "middle", "top"] = "bottom"


class RenderRequest(BaseModel):
    clips: list[ViralClipPlan]
    style: SubtitleStyle = Field(default_factory=SubtitleStyle)


class RenderedClip(BaseModel):
    title: str
    virality_score: int
    reason: str
    video_url: str


class JobStatusResponse(BaseModel):
    status: JobStatus
    draft_clips: list[ViralClipPlan] = Field(default_factory=list)
    clips: list[RenderedClip] = Field(default_factory=list)
    error: str | None = None
