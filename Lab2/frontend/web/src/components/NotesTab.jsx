import { useEffect, useState } from "react";
import {
  Download,
  FileLock2,
  KeyRound,
  Lock,
  RefreshCw,
  Trash2,
  Unlock,
  Upload,
} from "lucide-react";
import { getMasterKey } from "../api/auth";
import {
  deleteNote,
  getEncryptedNote,
  getLocalNoteKey,
  listNotes,
  removeLocalNoteKey,
  uploadEncryptedNote,
} from "../api/notes";
import {
  base64ToBytes,
  base64ToText,
  bytesToBase64,
  textToBase64,
} from "../wasm/crypto";
import { cn } from "../lib/cn";
import Pagination, { paginate } from "./Pagination";

const PAGE_SIZE = 5;

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function NotesTab({ user, wasmReady }) {
  const [notes, setNotes] = useState([]);
  const [page, setPage] = useState(1);
  const [loadingList, setLoadingList] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Create form state
  const [title, setTitle] = useState("");
  const [noteText, setNoteText] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);

  // Feedback
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Decrypted preview & fallback manual key prompt (only for legacy notes)
  const [preview, setPreview] = useState(null);
  const [manualKeyPrompt, setManualKeyPrompt] = useState(null);
  const [manualKey, setManualKey] = useState("");

  async function fetchNotes() {
    setLoadingList(true);
    try {
      const res = await listNotes();
      setNotes(res.notes || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingList(false);
    }
  }

  useEffect(() => {
    fetchNotes();
  }, []);

  function handleFileChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError("");
    setNotice("");

    const reader = new FileReader();
    reader.onload = () => {
      const bytes = new Uint8Array(reader.result);
      setSelectedFile({
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        base64: bytesToBase64(bytes),
      });
      if (!title.trim()) {
        setTitle(file.name);
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function handleUpload(e) {
    e.preventDefault();
    setError("");
    setNotice("");

    if (
      !wasmReady ||
      typeof window.goEncryptNote !== "function" ||
      typeof window.goEncryptWithKey !== "function"
    ) {
      setError("Go WASM chưa sẵn sàng, vui lòng đợi giây lát.");
      return;
    }

    const masterKey = getMasterKey();
    if (!masterKey) {
      setError("Không tìm thấy Master Key trong phiên. Vui lòng đăng nhập lại.");
      return;
    }

    const finalTitle = title.trim() || selectedFile?.name || "";
    if (!finalTitle) {
      setError("Vui lòng nhập tên ghi chú hoặc chọn file.");
      return;
    }
    if (!selectedFile && !noteText.trim()) {
      setError("Vui lòng nhập nội dung ghi chú hoặc chọn một file.");
      return;
    }

    const plainB64 = selectedFile
      ? selectedFile.base64
      : textToBase64(noteText);
    const mimeType = selectedFile ? selectedFile.type : "text/plain";
    const size = selectedFile
      ? selectedFile.size
      : new TextEncoder().encode(noteText).length;

    setSubmitting(true);
    try {
      // 1. Encrypt note content with a unique random per-note key
      const enc = window.goEncryptNote(plainB64);
      if (enc.error) {
        throw new Error(enc.error);
      }

      // 2. Wrap per-note key with user's Master Key (derived from password via PBKDF2)
      const wrappedKey = window.goEncryptWithKey(masterKey, enc.key);
      if (wrappedKey.error) {
        throw new Error(wrappedKey.error);
      }

      // 3. Upload ciphertext + wrapped key to server (Server never sees enc.key or masterKey)
      const res = await uploadEncryptedNote({
        title: finalTitle,
        mime_type: mimeType,
        size,
        nonce: enc.nonce,
        ciphertext: enc.ciphertext,
        encrypted_note_key: wrappedKey.ciphertext,
        key_nonce: wrappedKey.nonce,
      });

      setTitle("");
      setNoteText("");
      setSelectedFile(null);
      setNotice(
        `Đã mã hóa "${res.note.title}" bằng AES-256-GCM và bọc khóa bằng Master Key để đồng bộ đa thiết bị.`
      );
      await fetchNotes();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  function showDecryptedPreview(data, plaintextB64) {
    const isText =
      data.note.mime_type.startsWith("text/") ||
      data.note.title.endsWith(".txt") ||
      data.note.title.endsWith(".md");

    setPreview({
      note: data.note,
      plaintextB64,
      isText,
      text: isText ? base64ToText(plaintextB64) : "",
    });
  }

  async function handleOpenDecrypt(note) {
    setError("");
    setNotice("");
    if (!wasmReady || typeof window.goDecryptNote !== "function") {
      setError("Go WASM chưa sẵn sàng.");
      return;
    }

    try {
      const data = await getEncryptedNote(note.id);
      let noteKey = "";

      if (data.encrypted_note_key && data.key_nonce) {
        const masterKey = getMasterKey();
        if (!masterKey) {
          throw new Error("Thiếu Master Key trong phiên làm việc.");
        }
        const unwrapped = window.goDecryptNote(
          masterKey,
          data.key_nonce,
          data.encrypted_note_key
        );
        if (unwrapped.error) {
          throw new Error("Không thể mở khóa ghi chú bằng Master Key hiện tại.");
        }
        noteKey = unwrapped.plaintext;
      } else {
        noteKey = getLocalNoteKey(user.id, note.id);
        if (!noteKey) {
          setManualKeyPrompt({ noteId: note.id, title: note.title });
          setManualKey("");
          return;
        }
      }

      const dec = window.goDecryptNote(noteKey, data.nonce, data.ciphertext);
      if (dec.error) {
        throw new Error("Giải mã thất bại (sai khóa hoặc dữ liệu bị chỉnh sửa).");
      }

      showDecryptedPreview(data, dec.plaintext);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleManualDecrypt(noteId, keyB64) {
    setError("");
    try {
      const data = await getEncryptedNote(noteId);
      const dec = window.goDecryptNote(
        keyB64.trim(),
        data.nonce,
        data.ciphertext
      );
      if (dec.error) {
        throw new Error("Giải mã thất bại (sai khóa).");
      }
      setManualKeyPrompt(null);
      setManualKey("");
      showDecryptedPreview(data, dec.plaintext);
    } catch (err) {
      setError(err.message);
    }
  }

  function handleDownloadDecrypted() {
    if (!preview) return;
    const bytes = base64ToBytes(preview.plaintextB64);
    const blob = new Blob([bytes], {
      type: preview.note.mime_type || "application/octet-stream",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = preview.note.title;
    a.click();
    URL.revokeObjectURL(url);
  }

  async function handleDelete(note) {
    setError("");
    setNotice("");
    try {
      await deleteNote(note.id);
      removeLocalNoteKey(user.id, note.id);
      if (preview?.note.id === note.id) setPreview(null);
      setNotice(`Đã xóa ghi chú "${note.title}".`);
      await fetchNotes();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-sm font-medium text-emerald-700">
          {notice}
        </div>
      )}

      {/* Upload / Create Encrypted Note */}
      <form
        onSubmit={handleUpload}
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Tạo &amp; Mã hóa ghi chú mới
            </h2>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Nội dung được mã hóa AES-256-GCM bằng khóa riêng; khóa này được
              bọc bằng Master Key trước khi lưu lên server.
            </p>
          </div>
          <span className="font-mono text-[11px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-full self-start sm:self-auto">
            Zero-Knowledge Sync
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Tên ghi chú / Tên file
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="vd: mat-khau-wifi.txt hoặc tailieu.pdf"
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none transition shadow-sm"
            />
          </div>

          <div className="flex flex-col justify-end">
            <label className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 hover:bg-slate-100 px-4 py-2.5 text-xs font-bold text-slate-700 cursor-pointer transition">
              <Upload className="h-4 w-4 text-blue-600" />
              <span className="truncate">
                {selectedFile
                  ? `File: ${selectedFile.name} (${formatBytes(selectedFile.size)})`
                  : "Chọn tệp bất kỳ (.txt, .pdf, .docx...)"}
              </span>
              <input
                type="file"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {!selectedFile ? (
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Nội dung văn bản
            </label>
            <textarea
              rows={3}
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              placeholder="Nhập nội dung bí mật cần mã hóa và lưu trữ..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none transition shadow-sm"
            />
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-blue-200 bg-blue-50/60 px-4 py-2.5 text-xs text-blue-800">
            <span>
              Đang chọn tệp <strong>{selectedFile.name}</strong> (
              {formatBytes(selectedFile.size)})
            </span>
            <button
              type="button"
              onClick={() => setSelectedFile(null)}
              className="font-bold text-blue-700 hover:underline"
            >
              Bỏ chọn file
            </button>
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={!wasmReady || submitting}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-blue-300 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition cursor-pointer"
          >
            <Lock className="h-4 w-4" />
            {submitting ? "Đang mã hóa & tải lên..." : "Mã hóa & Lưu lên Server"}
          </button>
        </div>
      </form>

      {/* Decrypted Preview Box */}
      {preview && (
        <div className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-soft space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                Đã giải mã thành công tại trình duyệt
              </span>
              <h3 className="text-sm font-extrabold text-slate-900 mt-0.5">
                {preview.note.title}
              </h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadDecrypted}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white transition"
              >
                <Download className="h-3.5 w-3.5" />
                Tải file gốc
              </button>
              <button
                type="button"
                onClick={() => setPreview(null)}
                className="rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-bold text-slate-600 transition"
              >
                Đóng
              </button>
            </div>
          </div>

          {preview.isText ? (
            <pre className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs text-slate-800 whitespace-pre-wrap break-words max-h-64 overflow-y-auto font-mono">
              {preview.text}
            </pre>
          ) : (
            <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs text-slate-600">
              Tệp nhị phân đã được giải mã ({formatBytes(preview.note.size)}).
              Nhấn <strong>Tải file gốc</strong> để lưu về máy.
            </div>
          )}
        </div>
      )}

      {/* Fallback prompt only for legacy notes without wrapped key */}
      {manualKeyPrompt && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 space-y-3">
          <div className="text-xs font-bold text-amber-800">
            Ghi chú cũ &ldquo;{manualKeyPrompt.title}&rdquo; chưa có khóa bọc
            trên server. Nhập khóa AES-256 (Base64) để giải mã:
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
              placeholder="Dán khóa Base64..."
              className="flex-1 rounded-xl border border-amber-200 bg-white px-3.5 py-2 text-xs font-mono text-slate-900 focus:border-blue-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() =>
                handleManualDecrypt(manualKeyPrompt.noteId, manualKey)
              }
              className="rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white transition"
            >
              Giải mã
            </button>
            <button
              type="button"
              onClick={() => setManualKeyPrompt(null)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-600"
            >
              Hủy
            </button>
          </div>
        </div>
      )}

      {/* Stored Notes List */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Danh sách ghi chú đã lưu ({notes.length})
            </h2>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Đăng nhập trên bất kỳ thiết bị nào đều tự mở khóa bằng Master Key.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchNotes}
            disabled={loadingList}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600 transition"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", loadingList && "animate-spin")}
            />
            Làm mới
          </button>
        </div>

        {loadingList ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Đang tải danh sách ghi chú...
          </div>
        ) : notes.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-8 text-center text-xs text-slate-500">
            Chưa có ghi chú nào. Hãy tạo và mã hóa ghi chú đầu tiên ở khung phía
            trên.
          </div>
        ) : (
          <>
            <div className="mt-4 divide-y divide-slate-100">
              {paginate(notes, page, PAGE_SIZE).sliced.map((note) => {
                const hasWrappedKey = Boolean(note.encrypted_note_key);
                return (
                  <div
                    key={note.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
                        <FileLock2 className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 truncate">
                          {note.title}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono">
                            {formatBytes(note.size)}
                          </span>
                          <span>•</span>
                          <span>
                            {new Date(note.created_at).toLocaleString("vi-VN")}
                          </span>
                          <span>•</span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 font-bold",
                              hasWrappedKey
                                ? "text-emerald-600"
                                : "text-amber-600"
                            )}
                          >
                            <KeyRound className="h-3 w-3" />
                            {hasWrappedKey
                              ? "Đã bọc Master Key"
                              : "Ghi chú cũ (khóa cục bộ)"}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleOpenDecrypt(note)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white transition"
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        Giải mã &amp; Xem
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDelete(note)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-2.5 py-1.5 text-xs font-bold text-rose-700 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Xóa
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              page={page}
              totalItems={notes.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
