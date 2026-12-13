import { useState } from "react";
import { Lock, LogOut, ShieldCheck } from "lucide-react";
import { loginUser, setMasterKey, setToken } from "../api/auth";
import { initGoWasm } from "../wasm/crypto";

export default function UnlockVault({ user, onUnlocked, onLogout }) {
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleUnlock(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await initGoWasm();
      const res = await loginUser(user.username, password);
      const derived = window.goDeriveMasterKey(password, res.user.key_salt);
      if (derived.error) {
        throw new Error(derived.error);
      }
      setMasterKey(derived.masterKey);
      setToken(res.token);
      onUnlocked(res.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-[#f4f7fb] to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200/80 bg-white shadow-shell p-6 sm:p-8 space-y-5">
        <div className="text-center">
          <div className="inline-flex items-center justify-center h-12 w-12 rounded-2xl bg-blue-600 text-white shadow-md shadow-blue-600/25 mb-3">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-slate-900">
            Mở khóa kho ghi chú
          </h1>
          <p className="text-xs font-medium text-slate-500 mt-1">
            Phiên mới cho tài khoản <strong>{user.username}</strong>. Nhập mật
            khẩu để dẫn xuất lại Master Key tại trình duyệt.
          </p>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleUnlock} className="space-y-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Mật khẩu
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Nhập mật khẩu để mở khóa"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/50 pl-10 pr-3.5 py-2.5 text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none transition shadow-sm"
                required
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-blue-600 hover:bg-blue-500 disabled:bg-blue-300 text-white font-bold text-sm py-2.5 shadow-md shadow-blue-600/25 transition cursor-pointer"
          >
            {loading ? "Đang dẫn xuất Master Key..." : "Mở khóa"}
          </button>
        </form>

        <div className="pt-3 border-t border-slate-100 text-center">
          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-rose-600 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            Đăng xuất tài khoản khác
          </button>
        </div>
      </div>
    </div>
  );
}
