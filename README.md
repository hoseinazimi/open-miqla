# OpenMiqla Studio

**Open-source AI viral video clipper** powered by **FastAPI**, **Google Gemini API**, **MediaPipe**, and **FFmpeg** — with native **Persian (RTL)** & **English** subtitle rendering, smart 9:16 face-tracking, and a live subtitle editor.

[![Python 3.11+](https://img.shields.io/badge/python-3.11+-blue.svg)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115+-009688.svg)](https://fastapi.tiangolo.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-amber.svg)](LICENSE)

[English](#features) | [فارسی](#معرفی-پروژه-فارسی)

---

## Features

- **AI Viral Moment Detection:** Uses Google Gemini (`google-genai` SDK) to analyze long videos, score hooks (1–100), and generate punchy subtitle segments.
- **YouTube & Local MP4 Support:** Paste a YouTube link (`yt-dlp`) or drag-and-drop local `.mp4`, `.mov`, `.mkv`, `.webm` files (chunked upload up to 500 MB).
- **Smart Auto-Reframe (9:16):** Tracks the active speaker using **MediaPipe + OpenCV** with EMA smoothing for jitter-free vertical framing.
- **Pre-Render Subtitle Editor & Style Customizer:** Edit text/timestamps, add or delete lines, and customize subtitle color, font size, and vertical Safe Zone before final FFmpeg rendering.
- **Native Persian (RTL) & English Subtitles:** Uses ASS (`libass`) with **Vazirmatn** font and RTL markers so Persian letters never break or reverse.

## Quick Start (Docker — Recommended)

1. Clone the repository and configure your API key:
   ```bash
   git clone https://github.com/hoseinazimi/open-miqla.git
   cd open-miqla
   cp .env.example .env
   # Add your GEMINI_API_KEY inside .env
   ```

2. Build and run with Docker Compose (FFmpeg & Vazirmatn font are installed automatically):
   ```bash
   docker compose up --build
   ```

3. Open `http://localhost:8000` in your browser.

## Local Setup (Without Docker)

- **Prerequisites:** Python 3.11+, `ffmpeg` in your system `PATH`, and `Vazirmatn-Bold.ttf` placed inside `fonts/`.

```bash
python -m venv .venv
# Windows: .venv\Scripts\activate | Linux/Mac: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload
```

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `POST` | `/api/process` | Submit a YouTube URL for AI analysis |
| `POST` | `/api/upload` | Upload a local video file (multipart/form-data) |
| `GET` | `/api/jobs/{job_id}` | Poll job status, draft subtitles, and final clips |
| `POST` | `/api/jobs/{job_id}/render` | Confirm edited subtitles & style to start FFmpeg render |

---

<div dir="rtl">

## معرفی پروژه (فارسی)

**OpenMiqla Studio** یک جایگزین رایگان و متن‌باز برای ابزارهای تبدیل ویدیوی طولانی به شورتس و ریلز (مشابه Miqla و OpusClip) است که با **FastAPI**، **Gemini API**، **MediaPipe** و **FFmpeg** ساخته شده و به‌طور ویژه از **زیرنویس فارسی استاندارد (راست‌چین + نیم‌فاصله)** پشتیبانی می‌کند.

### قابلیت‌های کلیدی
- **تشخیص لحظات وایرال با Gemini:** تحلیل کامل ویدیو، امتیازدهی وایرال (۱ تا ۱۰۰) و استخراج خودکار متن و زمان‌بندی.
- **پشتیبانی از لینک یوتیوب و آپلود مستقیم:** امکان وارد کردن لینک یوتیوب یا کشیدن و رها کردن (Drag & Drop) فایل ویدیویی از کامپیوتر.
- **تعقیب هوشمند چهره (Auto Reframe):** برش عمودی ۹:۱۶ با دنبال کردن نرم چهره گوینده توسط MediaPipe و OpenCV.
- **ویرایشگر زیرنویس و تنظیم استایل قبل از رندر:** امکان اصلاح متن، افزودن/حذف خط زیرنویس، تغییر رنگ، سایز فونت و موقعیت عمودی (Safe Zone) قبل از رندر نهایی.
- **رندر بدون نقص فارسی:** استفاده از فرمت ASS و فونت **وزیرمتن** بدون مشکل جدا شدن یا برعکس شدن حروف فارسی در FFmpeg.

### راه‌اندازی سریع با داکر
```bash
git clone https://github.com/hoseinazimi/open-miqla.git
cd open-miqla
cp .env.example .env
# کلید GEMINI_API_KEY را در فایل .env وارد کنید
docker compose up --build
```
سپس در مرورگر آدرس `http://localhost:8000` را باز کنید.

</div>

## License

MIT License — free for personal and commercial use.
