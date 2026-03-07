// Shared Utilities
export function $(id) {
  return document.getElementById(id);
}
export function el(tag, cls) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  return e;
}

export function shuffle(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick(arr, n) {
  return shuffle([...arr]).slice(0, n);
}
export function rIdx(len) {
  return Math.floor(Math.random() * len);
}

export function toast(msg, type = "ok") {
  const t = $("toast");
  if (!t) return;
  t.textContent = msg;
  t.className = "toast vis " + type;
  setTimeout(() => t.classList.remove("vis"), 2500);
}

// Audio
let audioCtx = null;
export function beep(freq = 800, dur = 0.12, type = "sine", vol = 0.15) {
  try {
    if (!audioCtx)
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.value = freq;
    g.gain.value = vol;
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start();
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.stop(audioCtx.currentTime + dur);
  } catch (e) {}
}

export function sndOk() {
  beep(800, 0.12);
  setTimeout(() => beep(1100, 0.15), 100);
}
export function sndNo() {
  beep(300, 0.2, "square", 0.08);
}

// TTS
import { ttsUrl } from "./api.js";
let ttsAudio = null;

function fallbackSpeak(text) {
  try {
    const u = new SpeechSynthesisUtterance(text.substring(0, 200));
    u.lang = "en-US";
    u.rate = 0.85;
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
  } catch (e) {}
}

export function speak(word) {
  if (!word) return;
  if (ttsAudio) {
    ttsAudio.pause();
    ttsAudio = null;
  }
  const url = ttsUrl(word);
  ttsAudio = new Audio(url);

  // Timeout: if not playing within 5s, use browser TTS
  const timeout = setTimeout(() => {
    if (ttsAudio && ttsAudio.readyState < 3) {
      ttsAudio.pause();
      ttsAudio = null;
      fallbackSpeak(word);
    }
  }, 5000);

  ttsAudio.onended = () => clearTimeout(timeout);
  ttsAudio.onerror = () => {
    clearTimeout(timeout);
    fallbackSpeak(word);
  };
  ttsAudio.play().catch(() => {
    clearTimeout(timeout);
    fallbackSpeak(word);
  });
}

export function speakLong(text, voice = "en-US-AriaNeural", rate = "-10%") {
  if (ttsAudio) {
    ttsAudio.pause();
    ttsAudio = null;
  }
  const url = ttsUrl(text, voice, rate);
  ttsAudio = new Audio(url);
  ttsAudio.onerror = () => fallbackSpeak(text);
  ttsAudio.play().catch(() => fallbackSpeak(text));
}

export function stopAudio() {
  if (ttsAudio) {
    ttsAudio.pause();
    ttsAudio = null;
  }
}

// SRS
export function srsUpdate(srsData, wordKey, quality) {
  if (!srsData[wordKey])
    srsData[wordKey] = { ease: 2.5, interval: 0, next: 0, reps: 0 };
  const s = srsData[wordKey];
  if (quality < 2) {
    s.interval = 0;
    s.reps = 0;
  } else {
    s.reps++;
    if (s.reps === 1) s.interval = 1;
    else if (s.reps === 2) s.interval = 3;
    else s.interval = Math.round(s.interval * s.ease);
    s.ease = Math.max(1.3, s.ease + (0.1 - (3 - quality) * 0.15));
  }
  s.next = Date.now() + s.interval * 86400000;
}

export function srsIsDue(srsData, wordKey) {
  if (!srsData[wordKey]) return true;
  return Date.now() >= srsData[wordKey].next;
}
