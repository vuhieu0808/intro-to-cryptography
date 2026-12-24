import { useEffect, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  KeyRound,
  Link2,
  RefreshCw,
  Shield,
  Trash2,
} from "lucide-react";
import { getMasterKey } from "../api/auth";
import { getEncryptedNote, getLocalNoteKey, listNotes } from "../api/notes";
import {
  createShareLink,
  listMyShares,
  recoverShareUrl,
  revokeShareLink,
} from "../api/share";
import { cn } from "../lib/cn";
import Pagination, { paginate } from "./Pagination";

const PAGE_SIZE = 5;

export default function ShareTab({ user, wasmReady }) {
  const [notes, setNotes] = useState([]);
  const [shares, setShares] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);

  // Form state
  const [selectedNoteId, setSelectedNoteId] = useState("");
  const [expiresInMinutes, setExpiresInMinutes] = useState(15);
  const [maxViews, setMaxViews] = useState(1);
  const [requireAuth, setRequireAuth] = useState(false);

  // Output & alerts
  const [generatedUrl, setGeneratedUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [copiedToken, setCopiedToken] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function fetchData() {
    setLoading(true);
    try {
      const [notesRes, sharesRes] = await Promise.all([
        listNotes(),
        listMyShares(),
      ]);
      const noteItems = notesRes.notes || [];
      setNotes(noteItems);
      setShares(sharesRes.shares || []);
      if (!selectedNoteId && noteItems.length > 0) {
        const firstWithKey = noteItems.find((n) =>
          Boolean(getLocalNoteKey(user.id, n.id))
        );
        setSelectedNoteId((firstWithKey || noteItems[0]).id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, []);

  async function handleCreateShare(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    setGeneratedUrl("");
    setCopied(false);

    if (
      !wasmReady ||
      typeof window.goGenerateECDHKeyPair !== "function" ||
      typeof window.goDeriveSessionKey !== "function" ||
      typeof window.goEncryptWithKey !== "function"
    ) {
      setError("Go WASM chưa sẵn sàng.");
      return;
    }

    if (!selectedNoteId) {
      setError("Vui lòng chọn một ghi chú để chia sẻ.");
      return;
    }

    setCreating(true);
    try {
      // 0. Unwrap per-note key from server using Master Key (or local fallback)
      let noteKey = "";
      const noteDetail = await getEncryptedNote(selectedNoteId);
      if (noteDetail.encrypted_note_key && noteDetail.key_nonce) {
        const masterKey = getMasterKey();
        if (!masterKey) {
          throw new Error("Thiếu Master Key trong phiên làm việc.");
        }
        const unwrapped = window.goDecryptNote(
          masterKey,
          noteDetail.key_nonce,
          noteDetail.encrypted_note_key
        );
        if (unwrapped.error) {
          throw new Error("Không thể mở khóa ghi chú bằng Master Key.");
        }
        noteKey = unwrapped.plaintext;
      } else {
        noteKey = getLocalNoteKey(user.id, selectedNoteId);
      }

      if (!noteKey) {
        throw new Error("Không tìm thấy khóa giải mã cho ghi chú này.");
      }

      // 1. Ephemeral ECDH X25519 key exchange (Sender A <-> Ephemeral Recipient B)
      const senderKP = window.goGenerateECDHKeyPair();
      const recipientKP = window.goGenerateECDHKeyPair();
      if (senderKP.error || recipientKP.error) {
        throw new Error(senderKP.error || recipientKP.error);
      }

      const derived = window.goDeriveSessionKey(
        senderKP.privateKey,
        recipientKP.publicKey
      );
      if (derived.error) {
        throw new Error(derived.error);
      }

      // 2. Wrap noteKey using the ephemeral session key (AES-256-GCM)
      const wrapped = window.goEncryptWithKey(derived.sessionKey, noteKey);
      if (wrapped.error) {
        throw new Error(wrapped.error);
      }

      // 2b. Wrap recipient private key with Master Key so owner can copy link again later across devices
      const masterKey = getMasterKey();
      let encryptedRecipientPriv = "";
      let privNonce = "";
      if (masterKey) {
        const wrappedPriv = window.goEncryptWithKey(
          masterKey,
          recipientKP.privateKey
        );
        if (wrappedPriv.error) {
          throw new Error("Không thể bọc khóa chia sẻ bằng Master Key.");
        }
        encryptedRecipientPriv = wrappedPriv.ciphertext;
        privNonce = wrappedPriv.nonce;
      }

      // 3. Send only wrapped key, sender public key & Master-Key-wrapped recipient priv to server
      const res = await createShareLink(selectedNoteId, {
        sender_pub: senderKP.publicKey,
        encrypted_note_key: wrapped.ciphertext,
        key_nonce: wrapped.nonce,
        encrypted_recipient_priv: encryptedRecipientPriv,
        priv_nonce: privNonce,
        expires_in_minutes: Number(expiresInMinutes),
        max_views: Number(maxViews),
        require_auth: requireAuth,
      });

      const fullUrl = `${window.location.origin}/?share=${encodeURIComponent(
        res.share.token
      )}#priv=${encodeURIComponent(recipientKP.privateKey)}`;

      setGeneratedUrl(fullUrl);
      try {
        await navigator.clipboard.writeText(fullUrl);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        setNotice(
          "Đã tạo liên kết chia sẻ E2EE và tự động sao chép vào clipboard."
        );
      } catch {
        setNotice("Đã tạo liên kết chia sẻ E2EE tạm thời thành công.");
      }
      await fetchData();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  async function handleCopyUrl() {
    if (!generatedUrl) return;
    await navigator.clipboard.writeText(generatedUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleCopyShareItem(shareItem) {
    setError("");
    try {
      const fullUrl = recoverShareUrl(shareItem, wasmReady);
      await navigator.clipboard.writeText(fullUrl);
      setCopiedToken(shareItem.token);
      setTimeout(() => setCopiedToken(""), 2000);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleRevoke(token) {
    setError("");
    setNotice("");
    try {
      await revokeShareLink(token);
      setNotice("Đã hủy liên kết chia sẻ.");
      await fetchData();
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

      {/* Create Share Link Form */}
      <form
        onSubmit={handleCreateShare}
        className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Tạo liên kết chia sẻ tạm thời (E2EE • ECDH X25519)
            </h2>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Khóa giải mã được bọc bằng khóa phiên X25519 và đặt khóa riêng ở
              URL fragment (#priv=...), server không thể đọc.
            </p>
          </div>
          <span className="font-mono text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full self-start sm:self-auto">
            ECDH X25519
          </span>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Chọn ghi chú
            </label>
            <select
              value={selectedNoteId}
              onChange={(e) => setSelectedNoteId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none transition shadow-sm"
            >
              {notes.length === 0 ? (
                <option value="">-- Chưa có ghi chú --</option>
              ) : (
                notes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.title}
                  </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Thời gian hết hạn
            </label>
            <select
              value={expiresInMinutes}
              onChange={(e) => setExpiresInMinutes(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none transition shadow-sm"
            >
              <option value={1}>1 phút (Test nhanh)</option>
              <option value={5}>5 phút</option>
              <option value={15}>15 phút</option>
              <option value={60}>1 giờ</option>
              <option value={1440}>24 giờ</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Giới hạn lượt xem
            </label>
            <select
              value={maxViews}
              onChange={(e) => setMaxViews(Number(e.target.value))}
              className="w-full rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none transition shadow-sm"
            >
              <option value={1}>1 lượt (Tự hủy sau khi đọc)</option>
              <option value={3}>3 lượt</option>
              <option value={5}>5 lượt</option>
              <option value={0}>Không giới hạn (chỉ theo giờ)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={requireAuth}
              onChange={(e) => setRequireAuth(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <Shield className="h-4 w-4 text-blue-600" />
            <span>Yêu cầu người nhận phải đăng nhập tài khoản</span>
          </label>

          <button
            type="submit"
            disabled={!wasmReady || creating || notes.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-blue-300 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-600/25 transition cursor-pointer"
          >
            <Link2 className="h-4 w-4" />
            {creating ? "Đang tạo liên kết..." : "Tạo liên kết chia sẻ E2EE"}
          </button>
        </div>

        {generatedUrl && (
          <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4 space-y-2">
            <div className="text-xs font-extrabold text-blue-900">
              Liên kết chia sẻ đã sẵn sàng (gửi URL này cho người nhận):
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                readOnly
                value={generatedUrl}
                className="flex-1 rounded-xl border border-blue-200 bg-white px-3 py-2 font-mono text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-4 py-2 text-xs font-bold text-white transition shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Đã chép
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Sao chép URL
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </form>

      {/* Active Share Links List */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">
              Liên kết đang quản lý ({shares.length})
            </h2>
            <p className="text-xs font-medium text-slate-500 mt-0.5">
              Server tự động dọn dẹp các liên kết hết hạn hoặc hết lượt xem mỗi
              30 giây.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600 transition"
          >
            <RefreshCw
              className={cn("h-3.5 w-3.5", loading && "animate-spin")}
            />
            Làm mới
          </button>
        </div>

        {shares.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
            Chưa có liên kết chia sẻ nào đang hoạt động.
          </div>
        ) : (
          <>
            <div className="mt-4 divide-y divide-slate-100">
              {paginate(shares, page, PAGE_SIZE).sliced.map((s) => {
                const expired = new Date(s.expires_at).getTime() <= Date.now();
                const exhausted =
                  s.max_views > 0 && s.current_views >= s.max_views;
                const active = !expired && !exhausted;

                return (
                  <div
                    key={s.token}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 truncate">
                          {s.note_title}
                        </span>
                        <span
                          className={cn(
                            "rounded-full border px-2 py-0.5 text-[11px] font-bold",
                            active
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : "bg-rose-50 text-rose-700 border-rose-200"
                          )}
                        >
                          {expired
                            ? "Hết hạn"
                            : exhausted
                            ? "Hết lượt"
                            : "Đang hoạt động"}
                        </span>
                        {s.require_auth && (
                          <span className="rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700">
                            Cần đăng nhập
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1 font-mono">
                          <KeyRound className="h-3 w-3" />
                          Lượt xem: {s.current_views}/
                          {s.max_views === 0 ? "∞" : s.max_views}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          Hết hạn:{" "}
                          {new Date(s.expires_at).toLocaleString("vi-VN")}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
                      {active &&
                        s.encrypted_recipient_priv &&
                        s.priv_nonce && (
                          <button
                            type="button"
                            onClick={() => handleCopyShareItem(s)}
                            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition"
                          >
                            {copiedToken === s.token ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-600" />
                                Đã chép
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                Copy link
                              </>
                            )}
                          </button>
                        )}
                      <button
                        type="button"
                        onClick={() => handleRevoke(s.token)}
                        className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-1.5 text-xs font-bold text-rose-700 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Hủy chia sẻ
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <Pagination
              page={page}
              totalItems={shares.length}
              pageSize={PAGE_SIZE}
              onPageChange={setPage}
            />
          </>
        )}
      </div>
    </div>
  );
}
