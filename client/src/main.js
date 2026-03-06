// Main Entry Point
import * as api from "./api.js";
import * as APP from "./app.js";
import { $, toast } from "./utils.js";
import { isLoggedIn, setupAuth, showAuthModal, logout } from "./auth.js";
import { FC, QZ, FL, MT, SP, LS, initModes } from "./modes/core.js";
import {
  PR,
  VP,
  IL,
  CHAT,
  SEARCH,
  STREAK,
  BOOKMARK,
  WOD,
  UTIL,
  initFeatures,
} from "./modes/advanced.js";

// Import CSS
import "./style.css";

async function boot() {
  // Wire all global modules
  initModes();
  initFeatures();

  // Wire global functions needed by HTML onclick handlers
  window.setFilter = APP.setFilterUI;
  window.setQzDir = APP.setQzDir;
  window.resetAll = APP.resetAll;
  window.speak = (w) => {
    import("./utils.js").then((u) => u.speak(w));
  };
  window.logout = logout;

  // Check auth
  if (!isLoggedIn()) {
    showAuthModal();
    setupAuth(onLoginSuccess);
    return;
  }

  // Try to verify token
  try {
    const { user } = await api.getMe();
    setupAuth(onLoginSuccess);
    await initApp(user);
  } catch (e) {
    showAuthModal();
    setupAuth(onLoginSuccess);
  }
}

async function onLoginSuccess(user) {
  await initApp(user);
}

async function initApp(user) {
  // Apply user theme
  if (user?.theme === "light") document.body.classList.add("light");
  else document.body.classList.remove("light");

  // Show username
  const userBtn = $("userBtn");
  if (userBtn) userBtn.textContent = "👤 " + (user?.username || "User");

  // Load data from server
  const progress = await APP.loadUserData();

  // Build UI
  APP.buildFromDecks();
  APP.renderDeckChips();
  APP.buildTopics();
  APP.selTopic(null);
  APP.setupModes();
  APP.setupKeys();
  APP.setupUpload();
  APP.setupSwipe();

  // Render streak
  STREAK.render(progress?.streak || { streak: 0, xp: 0, lastDate: "" });

  // Init lucide icons
  if (window.lucide) lucide.createIcons();

  toast("✅ Chào mừng, " + (user?.username || "bạn") + "!");
}

// Boot when DOM ready
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", boot);
} else {
  boot();
}
