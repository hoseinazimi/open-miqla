from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    gemini_api_key: str
    gemini_model: str = "gemini-2.5-flash"
    output_dir: Path = Path("outputs")
    fonts_dir: Path = Path("fonts")

    max_upload_size_mb: int = 500
    upload_chunk_size_bytes: int = 1024 * 1024  # 1 MB
    allowed_video_extensions: frozenset[str] = frozenset({".mp4", ".mov", ".mkv", ".webm"})

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    @property
    def max_upload_size_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024


settings = Settings()
settings.output_dir.mkdir(parents=True, exist_ok=True)
settings.fonts_dir.mkdir(parents=True, exist_ok=True)
