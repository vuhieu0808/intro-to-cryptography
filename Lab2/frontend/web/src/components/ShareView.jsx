import { useState } from "react";
import {
  ArrowLeft,
  Clock,
  Download,
  Lock,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { accessShareLink } from "../api/share";
import { base64ToBytes, base64ToText } from "../wasm/crypto";

export default function ShareView({
  token,
  user,
  wasmReady,
  wasmError,
  onRequireLogin,
  onGoHome,
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [requireLogin, setRequireLogin] = useState(false);
  const [decrypted, setDecrypted] = useState(null);

  function extractPrivateKeyFromHash() {
    const hash = window.location.hash || "";
    const match = hash.match(/priv=([^&]+)/);
    return match ? decodeURIComponent(match[1]) : "";
  }

  async function handleUnlock() {
    setError("");
    setRequireLogin(false);

    if (!wasmReady) {
      setError("Bộ giải mã Go WASM chưa sẵn sàng, vui lòng thử lại sau giây lát.");
      return;
    }

    let ephemeralPriv = extractPrivateKeyFromHash();
    if (!ephemeralPriv) {
      setError("URL thiếu khóa giải mã (#priv=...). Hãy kiểm tra lại đường dẫn được chia sẻ.");
      return;
    }

    setLoading(true);
    try {
      const data = await accessShareLink(token);

      // 1. Derive one-time session key using ECDH X25519
      const derived = window.goDeriveSessionKey(ephemeralPriv, data.sender_pub);
      ephemeralPriv = ""; // Clear from local variable
      if (derived.error) {
        throw new Error(derived.error);
      }
      let sessionKey = derived.sessionKey;

      // 2. Unwrap noteKey using session key
      const unwrapped = window.goDecryptNote(
        sessionKey,
        data.key_nonce,
        data.encrypted_note_key
      );
      sessionKey = ""; // Destroy session key after use
      if (unwrapped.error) {
        throw new Error("Không thể giải mã khóa phiên (sai khóa hoặc URL bị hỏng).");
      }

      // 3. Decrypt note content using noteKey
      const plain = window.goDecryptNote(
        unwrapped.plaintext,
        data.note_nonce,
        data.note_ciphertext
      );
      if (plain.error) {
        throw new Error("Giải mã nội dung ghi chú thất bại.");
      }

      const isText =
        (data.mime_type || "").startsWith("text/") ||
        data.note_title.endsWith(".txt") ||
        data.note_title.endsWith(".md");

      setDecrypted({
        title: data.note_title,
        mimeType: data.mime_type,
        size: data.size,
        expiresAt: data.expires_at,
        maxViews: data.max_views,
        currentViews: data.current_views,
        plaintextB64: plain.plaintext,
        isText,
        text: isText ? base64ToText(plain.plaintext) : "",
      });
    } catch (err) {
      if (err.status === 401) {
        setRequireLogin(true);
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function handleDownload() {
    if (!decrypted) return;
    const bytes = base64ToBytes(decrypted.plaintextB64);
    const blob = new Blob([bytes], {
      type: decrypted.mimeType || "application/octet-stream",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = decrypted.title;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-[#f4f7fb] to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-xl">
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-600/25 mb-3">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
            Ghi chú được chia sẻ bảo mật
          </h1>
          <p className="text-sm font-medium text-slate-500 mt-1">
            Giải mã đầu-cuối tại trình duyệt bằng ECDH X25519 + AES-256-GCM
          </p>
        </div>

        <div className="rounded-3xl border border-slate-200/80 bg-white shadow-shell p-6 sm:p-8 space-y-5">
          {wasmError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700">
              Lỗi Go WASM: {wasmError}
            </div>
          )}

          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700 space-y-2">
              <div>{error}</div>
              {requireLogin && !user && (
                <button
                  type="button"
                  onClick={onRequireLogin}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white transition"
                >
                  Đăng nhập ngay để mở liên kết
                </button>
              )}
            </div>
          )}

          {!decrypted ? (
            <div className="text-center space-y-4 py-4">
              <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 border border-blue-100">
                <Lock className="h-6 w-6" />
              </div>
              <div className="text-sm font-semibold text-slate-700">
                Nhấn nút bên dưới để tải bản mã từ server và giải mã bằng khóa
                phiên dùng một lần.
              </div>
              <p className="text-xs text-slate-500">
                Lưu ý: Mỗi lần mở sẽ tính 1 lượt xem theo quy định của người
                chia sẻ.
              </p>

              <button
                type="button"
                onClick={handleUnlock}
                disabled={!wasmReady || loading}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-blue-300 px-6 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition cursor-pointer"
              >
                <Unlock className="h-4 w-4" />
                {loading
                  ? "Đang giải mã..."
                  : wasmReady
                  ? "Mở & Giải mã ghi chú"
                  : "Đang nạp Go WASM..."}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
                    ✓ Giải mã thành công (Khóa phiên đã hủy)
                  </span>
                  <h2 className="text-base font-extrabold text-slate-900 mt-0.5">
                    {decrypted.title}
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  Tải file gốc
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                <span className="font-mono">
                  Lượt xem: {decrypted.currentViews}/
                  {decrypted.maxViews === 0 ? "∞" : decrypted.maxViews}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5" />
                  Hết hạn: {new Date(decrypted.expiresAt).toLocaleString("vi-VN")}
                </span>
              </div>

              {decrypted.isText ? (
                <pre className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs text-slate-800 whitespace-pre-wrap break-words max-h-72 overflow-y-auto font-mono">
                  {decrypted.text}
                </pre>
              ) : (
                <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs text-slate-600">
                  Tệp đã được giải mã an toàn. Nhấn <strong>Tải file gốc</strong>{" "}
                  để lưu về thiết bị của bạn.
                </div>
              )}
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex justify-between items-center">
            <button
              type="button"
              onClick={onGoHome}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-blue-600 transition"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Về trang chủ SecureNote
            </button>
            {user && (
              <span className="text-xs text-slate-400">
                Đang đăng nhập: <strong>{user.username}</strong>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
