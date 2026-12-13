import { useState } from "react";
import {
  Cpu,
  FileLock2,
  LayoutDashboard,
  LogOut,
  Menu,
  Share2,
  ShieldCheck,
  X,
} from "lucide-react";
import { cn } from "../lib/cn";

const NAV_ITEMS = [
  { id: "overview", label: "Tổng quan", icon: LayoutDashboard },
  { id: "notes", label: "Ghi chú & Mã hóa", icon: FileLock2 },
  { id: "share", label: "Chia sẻ E2EE", icon: Share2 },
  { id: "wasm", label: "Hệ thống WASM", icon: Cpu },
];

export default function Sidebar({ user, activeTab, onSelectTab, onLogout }) {
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleSelect(id) {
    onSelectTab(id);
    setMobileOpen(false);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-4">
      <div>
        {/* Brand */}
        <div className="flex items-center justify-between px-2 py-2 mb-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-md shadow-blue-600/25">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900 tracking-tight">
                SecureNote
              </div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                E2EE Workspace
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="md:hidden rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Đóng menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation */}
        <div className="px-2 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Điều hướng
          </span>
        </div>
        <nav className="space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={cn(
                  "w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition text-left",
                  isActive
                    ? "bg-blue-50 text-blue-600 font-bold border-l-4 border-blue-600 shadow-sm"
                    : "text-slate-600 font-medium hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    isActive ? "text-blue-600" : "text-slate-400"
                  )}
                />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* User Footer */}
      <div className="space-y-2 pt-4 border-t border-slate-100">
        <div className="rounded-xl border border-slate-200/80 bg-slate-50/80 p-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-700 text-xs font-extrabold uppercase">
              {user.username.slice(0, 2)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold text-slate-900">
                {user.username}
              </div>
              <div className="truncate font-mono text-[11px] text-slate-500">
                ID: {user.id.slice(0, 8)}...
              </div>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2 text-xs font-bold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition"
        >
          <LogOut className="h-3.5 w-3.5" />
          Đăng xuất
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="md:hidden sticky top-0 z-30 h-14 bg-white/95 backdrop-blur border-b border-slate-200/80 px-4 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/25">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <span className="text-sm font-extrabold text-slate-900">
            SecureNote
          </span>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="rounded-xl border border-slate-200/80 bg-white p-2 text-slate-600 hover:bg-slate-50"
          aria-label="Mở menu"
        >
          <Menu className="h-5 w-5" />
        </button>
      </header>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 backdrop-blur-[1px] md:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Slide-out Drawer */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200/80 transition-transform duration-200 ease-out md:hidden",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {sidebarContent}
      </aside>

      {/* Desktop Fixed Sidebar + Spacer */}
      <aside className="hidden md:block fixed left-0 top-0 h-screen w-64 border-r border-slate-200/80 bg-white z-30">
        {sidebarContent}
      </aside>
      <div className="hidden md:block w-64 shrink-0" />
    </>
  );
}
