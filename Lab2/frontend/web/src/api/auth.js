const TOKEN_KEY = "securenote_jwt";
const MASTER_KEY_STORAGE = "securenote_master_key";

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
  clearMasterKey();
}

export function getMasterKey() {
  return sessionStorage.getItem(MASTER_KEY_STORAGE) || "";
}

export function setMasterKey(key) {
  sessionStorage.setItem(MASTER_KEY_STORAGE, key);
}

export function clearMasterKey() {
  sessionStorage.removeItem(MASTER_KEY_STORAGE);
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Yêu cầu thất bại (${res.status})`);
  }
  return data;
}

export function registerUser(username, password) {
  return request("/api/register", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function loginUser(username, password) {
  return request("/api/login", {
    method: "POST",
    body: JSON.stringify({ username, password }),
  });
}

export function fetchCurrentUser() {
  return request("/api/me");
}
