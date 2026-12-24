import { getMasterKey, getToken } from "./auth";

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

export function recoverShareUrl(shareItem, wasmReady) {
  if (!wasmReady || typeof window.goDecryptNote !== "function") {
    throw new Error("Go WASM chưa sẵn sàng.");
  }
  const masterKey = getMasterKey();
  if (!masterKey) {
    throw new Error("Thiếu Master Key trong phiên làm việc để giải mã liên kết.");
  }
  if (!shareItem.encrypted_recipient_priv || !shareItem.priv_nonce) {
    throw new Error("Liên kết cũ này không lưu khóa để sao chép lại.");
  }
  const dec = window.goDecryptNote(
    masterKey,
    shareItem.priv_nonce,
    shareItem.encrypted_recipient_priv
  );
  if (dec.error) {
    throw new Error("Không thể giải mã khóa liên kết bằng Master Key.");
  }
  return `${window.location.origin}/?share=${encodeURIComponent(
    shareItem.token
  )}#priv=${encodeURIComponent(dec.plaintext)}`;
}
