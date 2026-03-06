// Auth UI Module
import * as api from "./api.js";
import { $ } from "./utils.js";

export function showAuthModal() {
  const overlay = document.getElementById("authOverlay");
  if (overlay) overlay.classList.add("open");
}

export function hideAuthModal() {
  const overlay = document.getElementById("authOverlay");
  if (overlay) overlay.classList.remove("open");
}

export function isLoggedIn() {
  return !!api.getToken();
}

export function setupAuth(onSuccess) {
  const loginForm = $("loginForm");
  const registerForm = $("registerForm");
  const switchToRegister = $("switchToRegister");
  const switchToLogin = $("switchToLogin");
  const loginPanel = $("loginPanel");
  const registerPanel = $("registerPanel");
  const loginError = $("loginError");
  const registerError = $("registerError");

  if (switchToRegister) {
    switchToRegister.addEventListener("click", (e) => {
      e.preventDefault();
      loginPanel.style.display = "none";
      registerPanel.style.display = "block";
    });
  }
  if (switchToLogin) {
    switchToLogin.addEventListener("click", (e) => {
      e.preventDefault();
      registerPanel.style.display = "none";
      loginPanel.style.display = "block";
    });
  }

  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      loginError.textContent = "";
      const login = $("loginInput").value.trim();
      const password = $("loginPassword").value;
      if (!login || !password) {
        loginError.textContent = "Vui lòng nhập đầy đủ";
        return;
      }
      try {
        const data = await api.login(login, password);
        hideAuthModal();
        onSuccess(data.user);
      } catch (err) {
        loginError.textContent = err.message;
      }
    });
  }

  if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      registerError.textContent = "";
      const username = $("regUsername").value.trim();
      const email = $("regEmail").value.trim();
      const password = $("regPassword").value;
      if (!username || !email || !password) {
        registerError.textContent = "Vui lòng nhập đầy đủ";
        return;
      }
      if (password.length < 6) {
        registerError.textContent = "Mật khẩu ít nhất 6 ký tự";
        return;
      }
      try {
        const data = await api.register(username, email, password);
        hideAuthModal();
        onSuccess(data.user);
      } catch (err) {
        registerError.textContent = err.message;
      }
    });
  }

  // Listen for logout events
  window.addEventListener("auth:logout", () => {
    showAuthModal();
  });
}

export function logout() {
  api.setToken("");
  window.location.reload();
}
