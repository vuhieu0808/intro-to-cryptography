import { getToken } from "./auth";

async function noteRequest(path, options = {}) {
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

export function listNotes() {
  return noteRequest("/api/notes");
}

export function uploadEncryptedNote(payload) {
  return noteRequest("/api/notes", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function getEncryptedNote(noteId) {
  return noteRequest(`/api/notes/${encodeURIComponent(noteId)}`);
}

export function deleteNote(noteId) {
  return noteRequest(`/api/notes/${encodeURIComponent(noteId)}`, {
    method: "DELETE",
  });
}

// Local per-note key management (Server never receives these keys)
function keyStorageName(userId) {
  return `securenote_keys_${userId}`;
}

function readKeyMap(userId) {
  try {
    return JSON.parse(localStorage.getItem(keyStorageName(userId)) || "{}");
  } catch {
    return {};
  }
}

export function getLocalNoteKey(userId, noteId) {
  const map = readKeyMap(userId);
  return map[noteId] || "";
}

export function setLocalNoteKey(userId, noteId, key) {
  const map = readKeyMap(userId);
  map[noteId] = key;
  localStorage.setItem(keyStorageName(userId), JSON.stringify(map));
}

export function removeLocalNoteKey(userId, noteId) {
  const map = readKeyMap(userId);
  delete map[noteId];
  localStorage.setItem(keyStorageName(userId), JSON.stringify(map));
}
