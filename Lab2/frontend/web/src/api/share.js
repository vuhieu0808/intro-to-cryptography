import { getToken } from "./auth";

async function shareRequest(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Yêu cầu thất bại (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

export function createShareLink(noteId, payload) {
  return shareRequest(`/api/notes/${encodeURIComponent(noteId)}/share`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listMyShares() {
  return shareRequest("/api/shares");
}

export function accessShareLink(token) {
  return shareRequest(`/api/share/${encodeURIComponent(token)}`);
}

export function revokeShareLink(token) {
  return shareRequest(`/api/share/${encodeURIComponent(token)}`, {
    method: "DELETE",
  });
}
