// Core App State & Logic
import * as api from "./api.js";
import {
  $,
  el,
  shuffle,
  pick,
  rIdx,
  toast,
  sndOk,
  sndNo,
  speak,
  speakLong,
  stopAudio,
  beep,
  srsUpdate,
  srsIsDue,
} from "./utils.js";

// ===== STATE =====
export let allDecks = {};
export let activeDeck = "builtin";
export let allW = [],
  deck = [],
  idx = 0;
export let known = new Set(),
  wrong = new Set();
export let curTopic = null,
  mode = "flashcard",
  filter = "all";
export let qzDir = "en2vi";
export let autoTimer = null;
export let srsData = {};
export let bookmarkSet = new Set();

export function setIdx(i) {
  idx = i;
}
export function setMode(m) {
  mode = m;
}
export function setDeck(d) {
  deck = d;
}
export function setFilter(f) {
  filter = f;
}
export function wKey(w) {
  return activeDeck + "::" + w.word;
}

// ===== DATA LOADING =====
export async function loadUserData() {
  try {
    const [decksRes, progressRes] = await Promise.all([
      api.getDecks(),
      api.getProgress(),
    ]);
    allDecks = decksRes.decks || {};
    const p = progressRes.progress || {};
    known = new Set(p.known || []);
    wrong = new Set(p.wrong || []);
    bookmarkSet = new Set(p.bookmarks || []);
    activeDeck = p.activeDeck || "builtin";
    srsData = p.srsData || {};
    return p;
  } catch (e) {
    console.error("Load data error:", e);
    return {};
  }
}

// ===== SAVE =====
let saveTimeout = null;
export function saveState() {
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(async () => {
    try {
      await api.saveProgress({
        known: [...known],
        wrong: [...wrong],
        bookmarks: [...bookmarkSet],
        activeDeck,
        srsData,
      });
    } catch (e) {
      console.warn("Save error:", e);
    }
  }, 1000);
}

// ===== BUILD =====
export function buildFromDecks() {
  allW = [];
  const d = allDecks[activeDeck] || {};
  for (const [t, ws] of Object.entries(d))
    for (const w of ws) allW.push({ ...w, topic: t });
}

export function renderDeckChips() {
  const c = $("deckChips");
  if (!c) return;
  c.innerHTML = "";
  for (const [k, d] of Object.entries(allDecks)) {
    const total = Object.values(d).reduce((s, a) => s + a.length, 0);
    const chip = el("div", "dchip" + (activeDeck === k ? " on" : ""));
    chip.innerHTML =
      `<span>${k === "builtin" ? "🖥️ IELTS 1200" : "📂 " + k}</span><span class="cnt">(${total})</span>` +
      (k !== "builtin" ? `<span class="x" data-dk="${k}">×</span>` : "");
    chip.onclick = (e) => {
      if (e.target.classList.contains("x")) {
        const dk = e.target.dataset.dk;
        delete allDecks[dk];
        if (activeDeck === dk) activeDeck = "builtin";
        api.deleteDeck(dk).catch(() => {});
        renderDeckChips();
        buildFromDecks();
        buildTopics();
        selTopic(null);
        saveState();
        return;
      }
      activeDeck = k;
      buildFromDecks();
      renderDeckChips();
      buildTopics();
      selTopic(null);
    };
    c.appendChild(chip);
  }
  updateSub();
}

export function updateSub() {
  const h = $("hdrSub");
  if (!h) return;
  const t = allW.length,
    tp = Object.keys(allDecks[activeDeck] || {}).length;
  h.textContent = `${t} từ · ${tp} chủ đề · 9 chế độ học`;
}

export function buildTopics() {
  const g = $("tGrid");
  if (!g) return;
  g.innerHTML = "";
  const d = allDecks[activeDeck] || {};
  const b = el("button", "tbtn on");
  b.innerHTML = `Tất cả<span class="c">(${allW.length})</span>`;
  b.dataset.t = "__all__";
  b.onclick = () => selTopic(null);
  g.appendChild(b);
  for (const [t, ws] of Object.entries(d)) {
    const b2 = el("button", "tbtn");
    b2.innerHTML = `${t}<span class="c">(${ws.length})</span>`;
    b2.dataset.t = t;
    b2.onclick = () => selTopic(t);
    g.appendChild(b2);
  }
}

export function selTopic(t) {
  curTopic = t;
  document
    .querySelectorAll(".tbtn")
    .forEach((b) =>
      b.classList.toggle(
        "on",
        t === null ? b.dataset.t === "__all__" : b.dataset.t === t,
      ),
    );
  applyFilter();
}

export function setFilterUI(f) {
  filter = f;
  document
    .querySelectorAll(".fbtn")
    .forEach((b) => b.classList.toggle("on", b.dataset.f === f));
  applyFilter();
}

export function applyFilter() {
  let base =
    curTopic === null ? [...allW] : allW.filter((w) => w.topic === curTopic);
  if (filter === "unknown") base = base.filter((w) => wrong.has(wKey(w)));
  else if (filter === "known") base = base.filter((w) => known.has(wKey(w)));
  else if (filter === "unreviewed")
    base = base.filter((w) => !known.has(wKey(w)) && !wrong.has(wKey(w)));
  else if (filter === "srs")
    base = base.filter((w) => srsIsDue(srsData, wKey(w)));
  deck = base;
  idx = 0;
  refresh();
}

export function setQzDir(d) {
  qzDir = d;
  document
    .querySelectorAll(".qz-dir-btn")
    .forEach((b) => b.classList.toggle("on", b.dataset.dir === d));
  window.QZ && window.QZ.next();
}

export function upStats() {
  const base =
    curTopic === null ? allW : allW.filter((w) => w.topic === curTopic);
  const n = base.length;
  const k = base.filter((w) => known.has(wKey(w))).length;
  const u = base.filter((w) => wrong.has(wKey(w))).length;
  const p = n ? Math.round((k / n) * 100) : 0;
  if ($("sTotal")) $("sTotal").textContent = n;
  if ($("sKnown")) $("sKnown").textContent = k;
  if ($("sWrong")) $("sWrong").textContent = u;
  if ($("sPct")) $("sPct").textContent = p + "%";
  if ($("pBar")) $("pBar").style.width = p + "%";
  saveState();
}

export function showEmpty(prefix, show) {
  const emp = $(prefix + "Empty"),
    cnt = $(prefix + "Content");
  if (!emp) return;
  if (show) {
    emp.classList.remove("hidden");
    if (cnt) cnt.classList.add("hidden");
  } else {
    emp.classList.add("hidden");
    if (cnt) cnt.classList.remove("hidden");
  }
}

export function refresh() {
  clearTimeout(autoTimer);
  autoTimer = null;
  upStats();
  if (mode === "flashcard" && window.FC) window.FC.show();
  if (mode === "quiz" && window.QZ) window.QZ.next();
  if (mode === "fill" && window.FL) window.FL.next();
  if (mode === "match" && window.MT) window.MT.newRound();
  if (mode === "spell" && window.SP) window.SP.next();
  if (mode === "list" && window.LS) window.LS.render();
  if (mode === "practice" && window.PR) window.PR.init();
  if (mode === "vocabplus" && window.VP) window.VP.init();
  if (mode === "ielts" && window.IL) window.IL.init();
}

export function resetAll() {
  known.clear();
  wrong.clear();
  idx = 0;
  filter = "all";
  document
    .querySelectorAll(".fbtn")
    .forEach((b) => b.classList.toggle("on", b.dataset.f === "all"));
  applyFilter();
  saveState();
  toast("Đã reset tiến độ!");
}

export function setupModes() {
  document.querySelectorAll(".mbtn").forEach((b) => {
    b.addEventListener("click", () => {
      document
        .querySelectorAll(".mbtn")
        .forEach((x) => x.classList.remove("on"));
      b.classList.add("on");
      if (mode === "match" && window.mtInt) {
        clearInterval(window.mtInt);
        window.mtInt = null;
      }
      clearTimeout(autoTimer);
      autoTimer = null;
      mode = b.dataset.m;
      document
        .querySelectorAll(".panel")
        .forEach((p) => p.classList.remove("vis"));
      $("p-" + mode)?.classList.add("vis");
      refresh();
    });
  });
}

export function setupKeys() {
  document.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (mode === "flashcard" && window.FC) {
      if (e.code === "Space") {
        e.preventDefault();
        window.FC.flip();
      }
      if (e.code === "ArrowRight") {
        e.preventDefault();
        window.FC.hit();
      }
      if (e.code === "ArrowLeft") {
        e.preventDefault();
        window.FC.miss();
      }
    }
  });
}

export function setupSwipe() {
  const wrap = $("fcWrap");
  if (!wrap) return;
  let sx = 0,
    sy = 0,
    isTouchEvent = false;
  wrap.addEventListener(
    "touchstart",
    (e) => {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      isTouchEvent = true;
    },
    { passive: true },
  );
  wrap.addEventListener(
    "touchend",
    (e) => {
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        if (dx > 0) window.FC?.hit();
        else window.FC?.miss();
      } else if (Math.abs(dx) < 15 && Math.abs(dy) < 15) {
        window.FC?.flip();
      }
      setTimeout(() => {
        isTouchEvent = false;
      }, 100);
    },
    { passive: true },
  );
  wrap.addEventListener("click", (e) => {
    e.stopPropagation();
    if (isTouchEvent) return;
    window.FC?.flip();
  });
}

// ===== UPLOAD =====
export function setupUpload() {
  const zone = $("uploadZone"),
    inp = $("fileInput");
  if (!zone || !inp) return;
  zone.addEventListener("dragover", (e) => {
    e.preventDefault();
    zone.classList.add("drag");
  });
  zone.addEventListener("dragleave", () => zone.classList.remove("drag"));
  zone.addEventListener("drop", (e) => {
    e.preventDefault();
    zone.classList.remove("drag");
    if (e.dataTransfer.files.length) processFile(e.dataTransfer.files[0]);
  });
  inp.addEventListener("change", () => {
    if (inp.files.length) processFile(inp.files[0]);
    inp.value = "";
  });
}

async function processFile(file) {
  const zone = $("uploadZone"),
    prog = $("uzProgress"),
    pfill = $("uzPfill"),
    ptxt = $("uzPtext");
  zone.classList.add("processing");
  prog.classList.add("vis");
  pfill.style.width = "10%";
  ptxt.textContent = "Đang đọc file...";
  try {
    let text = "";
    if (file.name.endsWith(".pdf")) {
      text = await extractPDF(file, (p) => {
        pfill.style.width = Math.round(10 + p * 30) + "%";
      });
    } else {
      text = await file.text();
    }
    pfill.style.width = "40%";
    ptxt.textContent = "AI đang phân tích từ vựng...";
    if (text.length > 12000) text = text.substring(0, 12000) + "...[truncated]";
    pfill.style.width = "50%";
    const vocabData = await callAI(text, (p) => {
      pfill.style.width = Math.round(50 + p * 40) + "%";
    });
    pfill.style.width = "95%";
    ptxt.textContent = "Đang tạo flashcard...";
    if (vocabData && Object.keys(vocabData).length > 0) {
      const dn = file.name.replace(/\.[^.]+$/, "").substring(0, 20);
      allDecks[dn] = vocabData;
      activeDeck = dn;
      api.createDeck(dn, vocabData).catch(() => {});
      buildFromDecks();
      renderDeckChips();
      buildTopics();
      selTopic(null);
      const total = Object.values(vocabData).reduce((s, a) => s + a.length, 0);
      toast(`Trích xuất ${total} từ từ "${file.name}"!`);
      sndOk();
      saveState();
    } else {
      toast("Không trích xuất được từ vựng", "err");
      sndNo();
    }
  } catch (err) {
    console.error(err);
    toast("Lỗi: " + err.message, "err");
    sndNo();
  } finally {
    zone.classList.remove("processing");
    prog.classList.remove("vis");
    pfill.style.width = "0%";
  }
}

async function extractPDF(file, onP) {
  const ab = await file.arrayBuffer();
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const pdf = await window.pdfjsLib.getDocument({ data: ab }).promise;
  let text = "";
  for (let i = 1; i <= pdf.numPages; i++) {
    const pg = await pdf.getPage(i);
    const c = await pg.getTextContent();
    text += c.items.map((it) => it.str).join(" ") + "\n";
    if (onP) onP(i / pdf.numPages);
  }
  return text;
}

async function callAI(text, onP) {
  if (onP) onP(0);
  const sys =
    'You are a vocabulary extraction expert. Extract vocabulary words from the given text and organize them by topic.\nReturn ONLY valid JSON (no markdown, no backticks). Format:\n{"Topic":[{"word":"English","phonetic":"/IPA/","meaning":"Vietnamese meaning"}]}\nRules: group by topic (5-30 words each), include IPA phonetics, Vietnamese translations, 5-200 words total.';
  try {
    const d = await api.aiMessage(
      [{ role: "user", content: "Extract vocabulary:\n\n" + text }],
      sys,
    );
    if (onP) onP(0.9);
    const raw = d.content
      .map((c) => c.text || "")
      .join("")
      .replace(/```json|```/g, "")
      .trim();
    return JSON.parse(raw);
  } catch (e) {
    console.warn("AI fail:", e.message);
    return localExtract(text);
  }
}

function localExtract(text) {
  const lines = text.split("\n").filter((l) => l.trim()),
    words = [];
  for (const line of lines) {
    let m = line.match(/^([A-Za-z][\w\s'-]{0,40})\s+(\/[^/]+\/)\s+(.{2,})/);
    if (m)
      words.push({ word: m[1].trim(), phonetic: m[2], meaning: m[3].trim() });
    else {
      m = line.match(/^([A-Za-z][\w\s'-]{0,40})\s*[-–:]\s*(.{2,})/);
      if (m)
        words.push({ word: m[1].trim(), phonetic: "", meaning: m[2].trim() });
    }
  }
  if (!words.length) return {};
  return { Imported: words.slice(0, 100) };
}
