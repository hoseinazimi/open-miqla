const DEMO_CLIPS = {
  fa: [
    {
      title: "چرا ۹۰٪ ویدیوهای شورتس در ۳ ثانیه اول رد می‌شوند؟",
      start_sec: 42.0,
      end_sec: 78.5,
      virality_score: 94,
      reason: "شروع با یک آمار غافلگیرکننده و قلاب مستقیم که نرخ ماندگاری مخاطب (Retention) را بالا می‌برد.",
      subtitles: [
        { start_sec: 0.0, end_sec: 2.8, text: "بیشتر سازنده‌ها دقیقاً همین اشتباه رو می‌کنن" },
        { start_sec: 2.9, end_sec: 5.7, text: "۳ ثانیه اول رو با سلام و احوال‌پرسی می‌سوزونن" },
        { start_sec: 5.8, end_sec: 9.0, text: "به‌جاش باید مستقیم بری سر اصل ماجرا!" },
      ],
    },
    {
      title: "ترفند کادربندی ۹:۱۶ بدون لرزش برای ریلز و شورتس",
      start_sec: 125.0,
      end_sec: 162.0,
      virality_score: 88,
      reason: "آموزش سریع و کاربردی با قابلیت ذخیره (Save) بالا توسط تولیدکنندگان محتوا.",
      subtitles: [
        { start_sec: 0.0, end_sec: 3.1, text: "اگه وسط کادر نمونی مخاطب خسته می‌شه" },
        { start_sec: 3.2, end_sec: 6.4, text: "با تعقیب هوشمند چهره، کادر نرم دنبالت میاد" },
      ],
    },
  ],
  en: [
    {
      title: "Why 90% of Shorts Lose Viewers in the First 3 Seconds",
      start_sec: 42.0,
      end_sec: 78.5,
      virality_score: 94,
      reason: "Opens with a pattern-interrupt stat that drives immediate retention.",
      subtitles: [
        { start_sec: 0.0, end_sec: 2.8, text: "Most creators make this exact mistake" },
        { start_sec: 2.9, end_sec: 5.7, text: "They waste the first 3 seconds on intros" },
        { start_sec: 5.8, end_sec: 9.0, text: "Jump straight into the payoff instead!" },
      ],
    },
    {
      title: "Jitter-Free 9:16 Auto-Reframe for Talking-Head Videos",
      start_sec: 125.0,
      end_sec: 162.0,
      virality_score: 88,
      reason: "High save-rate practical workflow tip for short-form editors.",
      subtitles: [
        { start_sec: 0.0, end_sec: 3.1, text: "Static center crops cut off active speakers" },
        { start_sec: 3.2, end_sec: 6.4, text: "Smooth EMA face-tracking keeps you centered" },
      ],
    },
  ],
};

const state = {
  mode: "youtube",
  drafts: [],
  subtitleStyle: {
    primary_color: "#FFFF00",
    font_size: 72,
    vertical_position: "bottom",
  },
};

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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

function renderDemoResults(clips) {
  $("reviewSection").classList.add("hidden");
  $("resultsSection").classList.remove("hidden");
  $("resultsCount").textContent = `${clips.length} کلیپ (پیش‌نمایش استایل)`;

  const { primary_color, font_size, vertical_position } = state.subtitleStyle;
  const posClasses = { top: "justify-start pt-8", middle: "justify-center", bottom: "justify-end pb-10" };

  $("results").innerHTML = clips
    .map((clip) => {
      const firstLine = clip.subtitles[0]?.text || "زیرنویس نمونه";
      return `
      <article class="bg-studio-surface rounded-2xl overflow-hidden border border-studio-border flex flex-col">
        <div class="w-full aspect-[9/16] bg-gradient-to-b from-slate-900 via-black to-slate-950 p-5 flex flex-col items-center ${posClasses[vertical_position]} relative">
          <span class="absolute top-3 left-3 text-[10px] px-2 py-0.5 rounded bg-white/10 text-slate-300">9:16 Auto-Reframe Preview</span>
          <p class="font-extrabold text-center leading-snug"
            style="color: ${primary_color}; font-size: ${Math.round(font_size * 0.28)}px; text-shadow: 0 2px 8px rgba(0,0,0,0.95), -1px -1px 0 #000, 1px 1px 0 #000;">
            ${escapeAttr(firstLine)}
          </p>
        </div>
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
            <a href="https://github.com/hoseinazimi/open-miqla" target="_blank" rel="noopener"
              class="py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-studio-bg text-center text-xs font-bold transition">
              اجرای نسخه کامل
            </a>
          </div>
        </div>
      </article>`;
    })
    .join("");
}

function setupEventListeners() {
  $("tabYoutube").addEventListener("click", () => switchTab("youtube"));
  $("tabUpload").addEventListener("click", () => switchTab("upload"));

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

  $("clipForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    $("resultsSection").classList.add("hidden");
    $("reviewSection").classList.add("hidden");
    $("submitBtn").disabled = true;
    setActiveStep(2);

    const language = $("language").value;
    const maxClips = Number($("maxClips").value);

    setStatus("در حال شبیه‌سازی دریافت ویدیو...", "busy");
    await sleep(700);
    setStatus("هوش مصنوعی Gemini در حال یافتن لحظات وایرال (حالت دمو)...", "busy");
    await sleep(900);

    const sample = structuredClone(DEMO_CLIPS[language] || DEMO_CLIPS.fa).slice(0, maxClips);
    $("submitBtn").disabled = false;
    setActiveStep(3);
    setStatus("تحلیل دمو کامل شد — زیرنویس‌ها را ویرایش کنید", "done");
    renderDraftEditor(sample);
    showToast("پیش‌نویس دمو آماده است! می‌توانید متن و استایل زیرنویس را تست کنید.", "info");
  });

  $("confirmRenderBtn").addEventListener("click", async () => {
    syncDraftsFromDOM();
    $("confirmRenderBtn").disabled = true;
    setStatus("در حال شبیه‌سازی رندر ۹:۱۶ با استایل انتخاب‌شده...", "busy");
    await sleep(900);

    $("confirmRenderBtn").disabled = false;
    setActiveStep(4);
    setStatus("پیش‌نمایش خروجی دمو آماده شد!", "done");
    renderDemoResults(state.drafts);
    showToast("استایل و زیرنویس شما در کارت‌های ۹:۱۶ اعمال شد.", "success");
  });
}

setupEventListeners();
