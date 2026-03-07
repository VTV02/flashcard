// API Service Layer — replaces all localStorage + direct fetch calls
const API_BASE = "/api";

let token = localStorage.getItem("fc_token") || "";

export function setToken(t) {
  token = t;
  if (t) localStorage.setItem("fc_token", t);
  else localStorage.removeItem("fc_token");
}

export function getToken() {
  return token;
}

async function request(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...options.headers };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(API_BASE + path, { ...options, headers });
  if (res.status === 401) {
    setToken("");
    window.dispatchEvent(new Event("auth:logout"));
    throw new Error("Session expired");
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

// ===== Auth =====
export async function register(username, email, password) {
  const data = await request("/auth/register", {
    method: "POST",
    body: JSON.stringify({ username, email, password }),
  });
  setToken(data.token);
  return data;
}

export async function login(loginStr, password) {
  const data = await request("/auth/login", {
    method: "POST",
    body: JSON.stringify({ login: loginStr, password }),
  });
  setToken(data.token);
  return data;
}

export async function getMe() {
  return request("/auth/me");
}

export async function updateTheme(theme) {
  return request("/auth/theme", {
    method: "PUT",
    body: JSON.stringify({ theme }),
  });
}

// ===== Decks =====
export async function getDecks() {
  return request("/decks");
}

export async function createDeck(name, topics) {
  return request("/decks", {
    method: "POST",
    body: JSON.stringify({ name, topics }),
  });
}

export async function deleteDeck(name) {
  return request(`/decks/${encodeURIComponent(name)}`, { method: "DELETE" });
}

// ===== Progress =====
export async function getProgress() {
  return request("/progress");
}

export async function saveProgress(data) {
  return request("/progress", {
    method: "PUT",
    body: JSON.stringify(data),
  });
}

export async function addXP(points) {
  return request("/progress/xp", {
    method: "POST",
    body: JSON.stringify({ points }),
  });
}

// ===== Proxy (TTS / Image / AI) =====
export function ttsUrl(text, voice = "en-US-AriaNeural", rate = "-5%") {
  return `${API_BASE}/tts?text=${encodeURIComponent(text)}&voice=${encodeURIComponent(voice)}&rate=${encodeURIComponent(rate)}`;
}

export function imageUrl(query) {
  return `${API_BASE}/image?q=${encodeURIComponent(query)}`;
}

export async function aiMessage(messages, system, maxTokens = 2048) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const res = await fetch(API_BASE + "/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-haiku-4-5-20251001",
        max_tokens: maxTokens,
        system,
        messages,
      }),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error("API " + res.status);
    return res.json();
  } finally {
    clearTimeout(timeout);
  }
}
