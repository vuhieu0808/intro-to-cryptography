import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Cpu,
  FileLock2,
  KeyRound,
  Link2,
  RefreshCw,
  Share2,
  Trash2,
  XCircle,
} from "lucide-react";
import Sidebar from "./Sidebar";
import NotesTab from "./NotesTab";
import ShareTab from "./ShareTab";
import Pagination, { paginate } from "./Pagination";
import { listNotes } from "../api/notes";
import { listMyShares, recoverShareUrl, revokeShareLink } from "../api/share";
import { cn } from "../lib/cn";

function StatusBadge({ status, label, ping = false }) {
  const styles = {
    online: "bg-emerald-50 text-emerald-700 border-emerald-200",
    error: "bg-rose-50 text-rose-700 border-rose-200",
    busy: "bg-purple-50 text-purple-700 border-purple-200",
    pending: "bg-amber-50 text-amber-700 border-amber-200",
    neutral: "bg-slate-100 text-slate-600 border-slate-200",
  };

  const dotStyles = {
    online: "bg-emerald-500",
    error: "bg-rose-500",
    busy: "bg-purple-600",
    pending: "bg-amber-500",
    neutral: "bg-slate-400",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold",
        styles[status] || styles.neutral
      )}
    >
      <span className="relative flex h-1.5 w-1.5">
        {ping && (
          <span
            className={cn(
              "animate-ping absolute inline-flex h-full w-full rounded-full opacity-75",
              dotStyles[status] || dotStyles.neutral
            )}
          />
        )}
        <span
          className={cn(
            "relative inline-flex rounded-full h-1.5 w-1.5",
            dotStyles[status] || dotStyles.neutral
          )}
        />
      </span>
      {label}
    </span>
  );
}

function formatBytes(bytes) {
  if (!bytes) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

const PAGE_SIZE = 5;

function OverviewTab({ onNavigate, wasmReady }) {
  const [notes, setNotes] = useState([]);
  const [shares, setShares] = useState([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [loadingShares, setLoadingShares] = useState(true);
  const [notesPage, setNotesPage] = useState(1);
  const [sharesPage, setSharesPage] = useState(1);
  const [copiedToken, setCopiedToken] = useState("");
  const [error, setError] = useState("");

  async function fetchNotesOnly() {
    setLoadingNotes(true);
    setError("");
    try {
      const res = await listNotes();
      setNotes(res.notes || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingNotes(false);
    }
  }

  async function fetchSharesOnly() {
    setLoadingShares(true);
    setError("");
    try {
      const res = await listMyShares();
      setShares(res.shares || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoadingShares(false);
    }
  }

  useEffect(() => {
    fetchNotesOnly();
    fetchSharesOnly();
  }, []);

  async function handleRevoke(token) {
    setError("");
    try {
      await revokeShareLink(token);
      await fetchSharesOnly();
    } catch (err) {
      setError(err.message);
    }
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

  const notesPaging = paginate(notes, notesPage, PAGE_SIZE);
  const sharesPaging = paginate(shares, sharesPage, PAGE_SIZE);

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Uploaded Notes / Files */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <FileLock2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Danh sách file / ghi chú đã tải lên ({notes.length})
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Các bản mã AES-256-GCM đang lưu trữ trên server.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchNotesOnly}
              disabled={loadingNotes}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600 transition"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", loadingNotes && "animate-spin")}
              />
              Làm mới
            </button>
            <button
              type="button"
              onClick={() => onNavigate("notes")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-1.5 text-xs font-bold text-white transition"
            >
              Quản lý &amp; Tải lên
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {loadingNotes ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Đang tải danh sách...
          </div>
        ) : notes.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
            Chưa có file hay ghi chú nào được tải lên.
          </div>
        ) : (
          <>
            <div className="mt-3 divide-y divide-slate-100">
              {notesPaging.sliced.map((note) => (
                <div
                  key={note.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-slate-900 truncate">
                      {note.title}
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-mono">{formatBytes(note.size)}</span>
                      <span>•</span>
                      <span>
                        {new Date(note.created_at).toLocaleString("vi-VN")}
                      </span>
                    </div>
                  </div>

                  <span
                    className={cn(
                      "inline-flex items-center gap-1 self-start sm:self-auto rounded-full border px-2.5 py-0.5 text-[11px] font-bold",
                      note.encrypted_note_key
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    )}
                  >
                    <KeyRound className="h-3 w-3" />
                    {note.encrypted_note_key ? "Đã bọc Master Key" : "Khóa cục bộ"}
                  </span>
                </div>
              ))}
            </div>

            <Pagination
              page={notesPaging.page}
              totalItems={notes.length}
              pageSize={PAGE_SIZE}
              onPageChange={setNotesPage}
            />
          </>
        )}
      </div>

      {/* Active Share Links */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-slate-900">
                Liên kết đang chia sẻ ({shares.length})
              </h2>
              <p className="text-xs font-medium text-slate-500">
                Theo dõi số lượt truy cập, thời gian hết hạn hoặc hủy chia sẻ.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchSharesOnly}
              disabled={loadingShares}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-600 transition"
            >
              <RefreshCw
                className={cn("h-3.5 w-3.5", loadingShares && "animate-spin")}
              />
              Làm mới
            </button>
            <button
              type="button"
              onClick={() => onNavigate("share")}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3.5 py-1.5 text-xs font-bold text-white transition"
            >
              <Link2 className="h-3.5 w-3.5" />
              Tạo liên kết mới
            </button>
          </div>
        </div>

        {loadingShares ? (
          <div className="py-8 text-center text-xs text-slate-500">
            Đang tải liên kết chia sẻ...
          </div>
        ) : shares.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
            Hiện không có liên kết chia sẻ nào.
          </div>
        ) : (
          <>
            <div className="mt-3 divide-y divide-slate-100">
              {sharesPaging.sliced.map((s) => {
                const expired = new Date(s.expires_at).getTime() <= Date.now();
                const exhausted =
                  s.max_views > 0 && s.current_views >= s.max_views;
                const active = !expired && !exhausted;

                return (
                  <div
                    key={s.token}
                    className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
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
                        <span className="font-mono">
                          Lượt xem: {s.current_views}/
                          {s.max_views === 0 ? "∞" : s.max_views}
                        </span>
                        <span>•</span>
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
              page={sharesPaging.page}
              totalItems={shares.length}
              pageSize={PAGE_SIZE}
              onPageChange={setSharesPage}
            />
          </>
        )}
      </div>
    </div>
  );
}

function SystemTab({ wasmReady, wasmError }) {
  const [health, setHealth] = useState(null);
  const [checking, setChecking] = useState(false);

  async function checkBackend() {
    setChecking(true);
    try {
      const res = await fetch("/api/health");
      const data = await res.json();
      setHealth({ ok: res.ok, data });
    } catch (err) {
      setHealth({ ok: false, error: err.message });
    } finally {
      setChecking(false);
    }
  }

  const exportedFuncs = [
    "goDeriveMasterKey",
    "goEncryptNote",
    "goEncryptWithKey",
    "goDecryptNote",
    "goGenerateECDHKeyPair",
    "goDeriveSessionKey",
  ];

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900">
            Kết nối Go Backend
          </h2>
          <button
            type="button"
            onClick={checkBackend}
            disabled={checking}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 px-3 py-1.5 text-xs font-bold text-white transition"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", checking && "animate-spin")} />
            Kiểm tra /api/health
          </button>
        </div>

        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-4 text-xs font-mono">
          {!health ? (
            <span className="font-sans text-slate-500">
              Nhấn nút kiểm tra để gọi API từ Backend Go.
            </span>
          ) : health.ok ? (
            <pre className="text-emerald-700 whitespace-pre-wrap">
              {JSON.stringify(health.data, null, 2)}
            </pre>
          ) : (
            <span className="text-rose-600">
              Lỗi kết nối: {health.error || "Không phản hồi"}
            </span>
          )}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold text-slate-900">
            Hàm mật mã Go WASM
          </h2>
          {wasmError ? (
            <StatusBadge status="error" label="× Lỗi WASM" />
          ) : (
            <StatusBadge
              status={wasmReady ? "online" : "busy"}
              label={wasmReady ? "ONLINE" : "ĐANG TẢI"}
            />
          )}
        </div>

        <div className="space-y-2">
          {exportedFuncs.map((fnName) => {
            const loaded = wasmReady && typeof window[fnName] === "function";
            return (
              <div
                key={fnName}
                className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50/60 px-3.5 py-2.5"
              >
                <span className="font-mono text-xs font-semibold text-slate-800">
                  window.{fnName}()
                </span>
                {loaded ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                ) : (
                  <XCircle className="h-4 w-4 text-slate-400" />
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default function Dashboard({ user, wasmReady, wasmError, onLogout }) {
  const [activeTab, setActiveTab] = useState("overview");

  const tabTitles = {
    overview: {
      title: "Tổng quan hệ thống",
      desc: "Trạng thái phiên đăng nhập và truy cập nhanh các chức năng bảo mật.",
    },
    notes: {
      title: "Ghi chú & Mã hóa AES-256-GCM",
      desc: "Mã hóa và giải mã văn bản hoặc tệp tin ngay tại trình duyệt bằng Go WASM.",
    },
    share: {
      title: "Chia sẻ E2EE (ECDH X25519)",
      desc: "Thỏa thuận khóa phiên dùng một lần giữa hai người dùng.",
    },
    wasm: {
      title: "Kiểm tra Backend & Go WASM",
      desc: "Xác nhận kết nối API và các hàm mật mã đã nạp từ crypto.wasm.",
    },
  };

  const currentHeader = tabTitles[activeTab] || tabTitles.overview;

  return (
    <div className="min-h-screen bg-[#f4f7fb] flex flex-col md:flex-row">
      <Sidebar
        user={user}
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onLogout={onLogout}
      />

      <main className="flex-1 overflow-y-auto p-4 sm:p-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                {currentHeader.title}
              </h1>
              <p className="text-sm font-medium text-slate-500 mt-1">
                {currentHeader.desc}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge
                status={wasmError ? "error" : wasmReady ? "online" : "busy"}
                label={
                  wasmError
                    ? "Go WASM lỗi"
                    : wasmReady
                    ? "Go WASM sẵn sàng"
                    : "Đang tải WASM"
                }
                ping={!wasmReady && !wasmError}
              />
            </div>
          </div>

          {activeTab === "overview" && (
            <OverviewTab
              user={user}
              wasmReady={wasmReady}
              wasmError={wasmError}
              onNavigate={setActiveTab}
            />
          )}
          {activeTab === "notes" && (
            <NotesTab user={user} wasmReady={wasmReady} />
          )}
          {activeTab === "share" && (
            <ShareTab user={user} wasmReady={wasmReady} />
          )}
          {activeTab === "wasm" && (
            <SystemTab wasmReady={wasmReady} wasmError={wasmError} />
          )}
        </div>
      </main>
    </div>
  );
}
