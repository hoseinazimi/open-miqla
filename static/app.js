const STATUS_LABELS = {
  queued: "در صف پردازش...",
  downloading: "در حال دانلود ویدیو از یوتیوب...",
  analyzing_with_gemini: "هوش مصنوعی Gemini در حال یافتن لحظات وایرال و استخراج زیرنویس...",
  awaiting_review: "تحلیل کامل شد — آماده ویرایش زیرنویس‌ها",
  rendering_clips: "در حال تعقیب چهره ۹:۱۶ و رندر نهایی با FFmpeg...",
  completed: "رندر نهایی با موفقیت انجام شد!",
};

const state = {
  mode: "youtube",
  activeJobId: null,
  drafts: [],
  pollTimer: null,
  subtitleStyle: {
    primary_color: "#FFFF00",
    font_size: 72,
    vertical_position: "bottom",
  },
};

const $ = (id) => document.getElementById(id);

function escapeAttr(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function showToast(message, type = "info") {
  const toast = $("toast");
  const styles = {
    info: "bg-studio-surface border-amber-500/50 text-amber-200",
    success: "bg-studio-surface border-emerald-500/50 text-emerald-300",
    error: "bg-studio-surface border-rose-500/60 text-rose-300",
  };
  toast.className = `fixed bottom-5 left-5 z-50 max-w-sm px-4 py-3 rounded-xl border text-sm font-medium shadow-2xl ${styles[type]}`;
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.add("hidden"), 4500);
}

function setActiveStep(stepNum) {
  [1, 2, 3, 4].forEach((n) => {
    const el = $(`step${n}`);
    if (!el) return;
    if (n < stepNum) {
      el.className = "px-3 py-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-emerald-300 font-medium";
    } else if (n === stepNum) {
      el.className = "px-3 py-1.5 rounded-full border border-amber-500/60 bg-amber-500/15 text-amber-300 font-semibold";
    } else {
      el.className = "px-3 py-1.5 rounded-full border border-studio-border text-studio-muted";
    }
  });
}

function setStatus(text, kind = "idle") {
  $("statusText").textContent = text;
  const dot = $("statusDot");
  const bar = $("progressBarWrap");

  const dotStyles = {
    busy: "w-2.5 h-2.5 rounded-full bg-amber-400 animate-ping",
    done: "w-2.5 h-2.5 rounded-full bg-emerald-400",
    error: "w-2.5 h-2.5 rounded-full bg-rose-500",
    idle: "w-2.5 h-2.5 rounded-full bg-slate-600",
  };
  dot.className = dotStyles[kind] || dotStyles.idle;
  bar.classList.toggle("hidden", kind !== "busy");
}

function switchTab(newMode) {
  state.mode = newMode;
  const isYt = newMode === "youtube";
  $("youtubeBox").classList.toggle("hidden", !isYt);
  $("uploadBox").classList.toggle("hidden", isYt);
  $("tabYoutube").setAttribute("aria-selected", String(isYt));
  $("tabUpload").setAttribute("aria-selected", String(!isYt));

  $("tabYoutube").className = isYt
    ? "px-4 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 text-studio-bg transition"
    : "px-4 py-1.5 rounded-lg text-xs font-semibold text-studio-muted hover:text-white transition";
  $("tabUpload").className = !isYt
    ? "px-4 py-1.5 rounded-lg text-xs font-semibold bg-amber-500 text-studio-bg transition"
    : "px-4 py-1.5 rounded-lg text-xs font-semibold text-studio-muted hover:text-white transition";
}

function updateFileLabel(file) {
  if (!file) return;
  const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
  const label = $("fileName");
  label.textContent = `${file.name} — ${sizeMb} MB`;
  label.classList.add("text-amber-300");
}

function updateStylePreview() {
  const { primary_color, font_size, vertical_position } = state.subtitleStyle;
  $("subColor").value = primary_color;
  $("subSizeVal").textContent = `${font_size}px`;

  const previewText = $("subPreviewText");
  previewText.style.color = primary_color;
  previewText.style.fontSize = `${Math.round(font_size * 0.25)}px`;

  const posClasses = {
    top: "justify-start",
    middle: "justify-center",
    bottom: "justify-end",
  };
  $("subPreviewBox").className =
    `md:col-span-4 bg-black rounded-xl border border-studio-border h-24 px-3 py-2 flex flex-col items-center overflow-hidden ${posClasses[vertical_position]}`;
}

function syncDraftsFromDOM() {
  $("draftsContainer").querySelectorAll("input[data-clip]").forEach((input) => {
    const clipIdx = Number(input.dataset.clip);
    const subIdx = Number(input.dataset.sub);
    const field = input.dataset.field;
    const target = state.drafts[clipIdx]?.subtitles[subIdx];
    if (target) {
      target[field] = field === "text" ? input.value : Number(input.value);
    }
  });
}

function renderDraftEditor(drafts) {
  state.drafts = drafts;
  const container = $("draftsContainer");
  $("reviewSection").classList.remove("hidden");

  container.innerHTML = drafts
    .map((clip, clipIdx) => {
      const rows = clip.subtitles
        .map(
          (sub, subIdx) => `
          <div class="grid grid-cols-12 gap-2 items-center">
            <input type="number" step="0.1" value="${sub.start_sec}" aria-label="زمان شروع"
              data-clip="${clipIdx}" data-sub="${subIdx}" data-field="start_sec"
              class="col-span-2 p-2 text-xs tabular rounded-lg bg-studio-input border border-studio-border text-center focus:border-amber-500" dir="ltr" />
            <input type="number" step="0.1" value="${sub.end_sec}" aria-label="زمان پایان"
              data-clip="${clipIdx}" data-sub="${subIdx}" data-field="end_sec"
              class="col-span-2 p-2 text-xs tabular rounded-lg bg-studio-input border border-studio-border text-center focus:border-amber-500" dir="ltr" />
            <input type="text" value="${escapeAttr(sub.text)}" aria-label="متن زیرنویس"
              data-clip="${clipIdx}" data-sub="${subIdx}" data-field="text"
              class="col-span-7 p-2 text-sm rounded-lg bg-studio-input border border-studio-border focus:border-amber-500" />
            <button type="button" data-action="delete-sub" data-clip="${clipIdx}" data-sub="${subIdx}" aria-label="حذف این خط"
              class="col-span-1 py-2 rounded-lg text-studio-muted hover:text-rose-400 hover:bg-rose-500/10 text-xs transition">
              ✕
            </button>
          </div>`
        )
        .join("");

      return `
        <article class="bg-studio-surface p-5 rounded-2xl border border-studio-border space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-3 border-b border-studio-border pb-3">
            <div class="flex items-center gap-2.5 flex-wrap">
              <span class="px-2.5 py-1 text-xs font-bold tabular rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">
                امتیاز وایرال: ${clip.virality_score}/100
              </span>
              <h3 class="font-bold text-sm sm:text-base">${escapeAttr(clip.title)}</h3>
            </div>
            <span class="text-xs text-studio-muted tabular px-2.5 py-1 rounded-lg bg-studio-input" dir="ltr">
              ${clip.start_sec}s → ${clip.end_sec}s
            </span>
          </div>
          <p class="text-xs text-studio-muted leading-relaxed">${escapeAttr(clip.reason)}</p>

          <div class="space-y-2 max-h-80 overflow-y-auto studio-scroll pl-1">
            <div class="grid grid-cols-12 gap-2 text-[11px] text-studio-muted px-1">
              <span class="col-span-2 text-center">شروع (ثانیه)</span>
              <span class="col-span-2 text-center">پایان (ثانیه)</span>
              <span class="col-span-7">متن زیرنویس</span>
              <span class="col-span-1 text-center">حذف</span>
            </div>
            ${rows}
          </div>

          <div class="pt-1">
            <button type="button" data-action="add-sub" data-clip="${clipIdx}"
              class="text-xs font-medium text-amber-400 hover:text-amber-300 px-3 py-1.5 rounded-lg border border-amber-500/30 hover:bg-amber-500/10 transition">
              + افزودن خط زیرنویس جدید
            </button>
          </div>
        </article>`;
    })
    .join("");
}

function renderResults(clips) {
  $("reviewSection").classList.add("hidden");
  $("resultsSection").classList.remove("hidden");
  $("resultsCount").textContent = `${clips.length} کلیپ آماده دانلود`;

  $("results").innerHTML = clips
    .map(
      (clip) => `
      <article class="bg-studio-surface rounded-2xl overflow-hidden border border-studio-border flex flex-col">
        <video src="${escapeAttr(clip.video_url)}" controls class="w-full aspect-[9/16] bg-black object-contain"></video>
        <div class="p-4 space-y-3 flex-1 flex flex-col justify-between">
          <div class="space-y-1.5">
            <span class="inline-block px-2.5 py-0.5 text-xs font-bold tabular rounded-md bg-amber-500/15 text-amber-300">
              امتیاز وایرال: ${clip.virality_score}/100
            </span>
            <h3 class="font-bold text-sm leading-snug">${escapeAttr(clip.title)}</h3>
            <p class="text-xs text-studio-muted leading-relaxed">${escapeAttr(clip.reason)}</p>
          </div>
          <div class="grid grid-cols-2 gap-2 pt-2">
            <button type="button" data-action="copy-title" data-title="${escapeAttr(clip.title)}"
              class="py-2 rounded-lg border border-studio-border hover:bg-studio-input text-xs font-medium transition">
              کپی عنوان
            </button>
            <a href="${escapeAttr(clip.video_url)}" download
              class="py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-studio-bg text-center text-xs font-bold transition">
              دانلود MP4
            </a>
          </div>
        </div>
      </article>`
    )
    .join("");
}

function pollJob(jobId) {
  clearInterval(state.pollTimer);
  state.pollTimer = setInterval(async () => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      const data = await res.json();
      setStatus(STATUS_LABELS[data.status] || data.status, "busy");

      if (data.status === "failed") {
        clearInterval(state.pollTimer);
        $("submitBtn").disabled = false;
        $("confirmRenderBtn").disabled = false;
        setStatus("خطا: " + data.error, "error");
        showToast(data.error || "پردازش با خطا متوقف شد.", "error");
      } else if (data.status === "awaiting_review") {
        clearInterval(state.pollTimer);
        $("submitBtn").disabled = false;
        setActiveStep(3);
        setStatus(STATUS_LABELS.awaiting_review, "done");
        renderDraftEditor(data.draft_clips);
        showToast("تحلیل تمام شد! زیرنویس‌ها را بررسی و تأیید کنید.", "info");
      } else if (data.status === "completed") {
        clearInterval(state.pollTimer);
        $("submitBtn").disabled = false;
        $("confirmRenderBtn").disabled = false;
        setActiveStep(4);
        setStatus(STATUS_LABELS.completed, "done");
        renderResults(data.clips);
        showToast("کلیپ‌های شما آماده دانلود هستند!", "success");
      }
    } catch {
      clearInterval(state.pollTimer);
      setStatus("ارتباط با سرور قطع شد.", "error");
    }
  }, 2500);
}

function setupEventListeners() {
  $("tabYoutube").addEventListener("click", () => switchTab("youtube"));
  $("tabUpload").addEventListener("click", () => switchTab("upload"));

  // Drag & Drop فایل
  const dropZone = $("dropZone");
  const fileInput = $("videoFile");
  fileInput.addEventListener("change", () => updateFileLabel(fileInput.files[0]));
  ["dragenter", "dragover"].forEach((ev) =>
    dropZone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropZone.classList.add("drop-active");
    })
  );
  ["dragleave", "drop"].forEach((ev) =>
    dropZone.addEventListener(ev, (e) => {
      e.preventDefault();
      dropZone.classList.remove("drop-active");
    })
  );
  dropZone.addEventListener("drop", (e) => {
    const file = e.dataTransfer.files[0];
    if (file) {
      const dt = new DataTransfer();
      dt.items.add(file);
      fileInput.files = dt.files;
      updateFileLabel(file);
    }
  });

  // کنترل‌های استایل زیرنویس
  $("subColor").addEventListener("input", (e) => {
    state.subtitleStyle.primary_color = e.target.value;
    updateStylePreview();
  });

  $("colorPresets").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-color]");
    if (!btn) return;
    state.subtitleStyle.primary_color = btn.dataset.color;
    updateStylePreview();
  });

  $("subSize").addEventListener("input", (e) => {
    state.subtitleStyle.font_size = Number(e.target.value);
    updateStylePreview();
  });

  $("subPos").addEventListener("change", (e) => {
    state.subtitleStyle.vertical_position = e.target.value;
    updateStylePreview();
  });

  // Event Delegation برای ویرایشگر زیرنویس (حذف و افزودن خط)
  $("draftsContainer").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;

    const action = btn.dataset.action;
    const clipIdx = Number(btn.dataset.clip);

    if (action === "delete-sub") {
      const subIdx = Number(btn.dataset.sub);
      syncDraftsFromDOM();
      state.drafts[clipIdx].subtitles.splice(subIdx, 1);
      renderDraftEditor(state.drafts);
    } else if (action === "add-sub") {
      syncDraftsFromDOM();
      const subs = state.drafts[clipIdx].subtitles;
      const lastEnd = subs.length ? Number(subs[subs.length - 1].end_sec) : 0;
      subs.push({
        start_sec: Number(lastEnd.toFixed(1)),
        end_sec: Number((lastEnd + 2.5).toFixed(1)),
        text: "",
      });
      renderDraftEditor(state.drafts);
    }
  });

  // Event Delegation برای گالری نتایج (کپی عنوان)
  $("results").addEventListener("click", async (e) => {
    const btn = e.target.closest('button[data-action="copy-title"]');
    if (!btn) return;
    try {
      await navigator.clipboard.writeText(btn.dataset.title || "");
      showToast("عنوان کلیپ کپی شد.", "success");
    } catch {
      showToast("امکان کپی خودکار وجود ندارد.", "error");
    }
  });

  // ارسال فرم تحلیل اولیه
  $("clipForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("resultsSection").classList.add("hidden");
    $("reviewSection").classList.add("hidden");
    $("submitBtn").disabled = true;
    setActiveStep(2);

    const language = $("language").value;
    const maxClips = Number($("maxClips").value);

    try {
      let res;
      if (state.mode === "youtube") {
        const url = $("url").value.trim();
        if (!url) throw new Error("لطفاً لینک یوتیوب را وارد کنید.");
        setStatus("در حال ارسال لینک به سرور...", "busy");
        res = await fetch("/api/process", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ youtube_url: url, language, max_clips: maxClips }),
        });
      } else {
        const file = fileInput.files[0];
        if (!file) throw new Error("لطفاً ابتدا یک فایل ویدیو انتخاب کنید.");
        setStatus("در حال آپلود فایل ویدیو...", "busy");
        const formData = new FormData();
        formData.append("file", file);
        formData.append("language", language);
        formData.append("max_clips", String(maxClips));
        res = await fetch("/api/upload", { method: "POST", body: formData });
      }

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.detail || "خطا در ارسال درخواست.");
      }

      const { job_id } = await res.json();
      state.activeJobId = job_id;
      pollJob(job_id);
    } catch (err) {
      $("submitBtn").disabled = false;
      setActiveStep(1);
      setStatus("خطا: " + err.message, "error");
      showToast(err.message, "error");
    }
  });

  // تأیید ویرایش‌ها و شروع رندر نهایی
  $("confirmRenderBtn").addEventListener("click", async () => {
    if (!state.activeJobId) return;
    syncDraftsFromDOM();
    $("confirmRenderBtn").disabled = true;
    setStatus("در حال ارسال زیرنویس‌های ویرایش‌شده برای رندر نهایی...", "busy");

    const res = await fetch(`/api/jobs/${state.activeJobId}/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        clips: state.drafts,
        style: state.subtitleStyle,
      }),
    });

    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      $("confirmRenderBtn").disabled = false;
      setStatus("خطا در شروع رندر.", "error");
      showToast(errData.detail || "رندر شروع نشد.", "error");
      return;
    }

    pollJob(state.activeJobId);
  });
}

setupEventListeners();
