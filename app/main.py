import logging
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from app.core.config import settings
from app.routers.clips import router as clips_router

logging.basicConfig(level=logging.INFO)

app = FastAPI(title="OpenMiqla", version="1.0.0")
app.include_router(clips_router)

app.mount("/outputs", StaticFiles(directory=settings.output_dir), name="outputs")
app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/", include_in_schema=False)
def serve_ui() -> FileResponse:
    return FileResponse("static/index.html")
