import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileLock2,
  KeyRound,
  RefreshCw,
  Share2,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import Sidebar from "./Sidebar";
import NotesTab from "./NotesTab";
import ShareTab from "./ShareTab";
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

function OverviewTab({ user, wasmReady, wasmError, onNavigate }) {
  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Tài khoản đang đăng nhập
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
              <ShieldCheck className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-xl font-extrabold text-slate-900 truncate">
            {user.username}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="font-mono text-xs text-slate-500">
              JWT • 24 giờ
            </span>
            <StatusBadge status="online" label="✓ Đã xác thực" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Bộ mã hóa Go WASM
            </span>
            <div
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl border",
                wasmError
                  ? "bg-rose-50 text-rose-600 border-rose-100"
                  : wasmReady
                  ? "bg-blue-50 text-blue-600 border-blue-100"
                  : "bg-purple-50 text-purple-600 border-purple-100"
              )}
            >
              <Cpu className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-xl font-extrabold text-slate-900">
            {wasmError ? "Lỗi tải WASM" : wasmReady ? "Sẵn sàng" : "Đang tải..."}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="font-mono text-xs text-slate-500">
              AES-256-GCM &amp; X25519
            </span>
            <StatusBadge
              status={wasmError ? "error" : wasmReady ? "online" : "busy"}
              label={wasmError ? "× Lỗi" : wasmReady ? "ONLINE" : "ĐANG NẠP"}
              ping={!wasmReady && !wasmError}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Tiến độ Lab 02
            </span>
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
              <FileLock2 className="h-5 w-5" />
            </div>
          </div>
          <div className="mt-3 text-xl font-extrabold text-slate-900">
            Xác thực &amp; WASM
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500">
              Lưu trữ &amp; URL chia sẻ
            </span>
            <StatusBadge status="pending" label="Đang phát triển" />
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft">
        <h2 className="text-sm font-extrabold text-slate-900">
          Thao tác nhanh
        </h2>
        <p className="text-xs font-medium text-slate-500 mt-1">
          Chọn chức năng bên dưới hoặc dùng thanh menu bên trái để thao tác trực
          tiếp.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <button
            type="button"
            onClick={() => onNavigate("notes")}
            className="group rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-blue-50/60 hover:border-blue-200 p-4 text-left transition"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/25">
                <FileLock2 className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 transition" />
            </div>
            <div className="mt-3 text-sm font-extrabold text-slate-900">
              Mã hóa &amp; Giải mã ghi chú
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Nhập văn bản hoặc chọn file để mã hóa bằng AES-256-GCM ngay trên
              trình duyệt.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("share")}
            className="group rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-blue-50/60 hover:border-blue-200 p-4 text-left transition"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
                <Share2 className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 transition" />
            </div>
            <div className="mt-3 text-sm font-extrabold text-slate-900">
              Trao đổi khóa ECDH X25519
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Thử tạo cặp khóa Diffie-Hellman và sinh khóa phiên chung giữa 2
              người dùng.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate("wasm")}
            className="group rounded-xl border border-slate-200/80 bg-slate-50/50 hover:bg-blue-50/60 hover:border-blue-200 p-4 text-left transition"
          >
            <div className="flex items-center justify-between">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-white shadow-sm">
                <Cpu className="h-5 w-5" />
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 group-hover:text-blue-600 transition" />
            </div>
            <div className="mt-3 text-sm font-extrabold text-slate-900">
              Kiểm tra Backend &amp; WASM
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Kiểm tra kết nối tới Go Backend (/api/health) và các hàm trong
              crypto.wasm.
            </p>
          </button>
        </div>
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
