import { useEffect, useState } from "react";
import {
  clearToken,
  fetchCurrentUser,
  getMasterKey,
  getToken,
} from "./api/auth";
import AuthPage from "./components/AuthPage";
import Dashboard from "./components/Dashboard";
import LoadingSkeleton from "./components/LoadingSkeleton";
import ShareView from "./components/ShareView";
import UnlockVault from "./components/UnlockVault";
import { initGoWasm } from "./wasm/crypto";

export default function App() {
  const [user, setUser] = useState(null);
  const [hasMasterKey, setHasMasterKey] = useState(() => Boolean(getMasterKey()));
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [wasmReady, setWasmReady] = useState(false);
  const [wasmError, setWasmError] = useState("");
  const [shareToken, setShareToken] = useState(() =>
    new URLSearchParams(window.location.search).get("share")
  );
  const [forceAuthForShare, setForceAuthForShare] = useState(false);

  useEffect(() => {
    initGoWasm()
      .then(() => setWasmReady(true))
      .catch((err) => setWasmError(err.message));

    const token = getToken();
    if (!token) {
      setCheckingAuth(false);
      return;
    }

    fetchCurrentUser()
      .then((res) => setUser(res.user))
      .catch(() => clearToken())
      .finally(() => setCheckingAuth(false));
  }, []);

  function handleLogout() {
    clearToken();
    setUser(null);
    setHasMasterKey(false);
  }

  function handleGoHome() {
    window.history.replaceState({}, "", "/");
    setShareToken(null);
    setForceAuthForShare(false);
  }

  if (checkingAuth) {
    return <LoadingSkeleton />;
  }

  if (shareToken && !forceAuthForShare) {
    return (
      <ShareView
        token={shareToken}
        user={user}
        wasmReady={wasmReady}
        wasmError={wasmError}
        onRequireLogin={() => setForceAuthForShare(true)}
        onGoHome={handleGoHome}
      />
    );
  }

  if (!user) {
    return (
      <AuthPage
        onSuccess={(u) => {
          setUser(u);
          setHasMasterKey(Boolean(getMasterKey()));
          setForceAuthForShare(false);
        }}
      />
    );
  }

  if (!hasMasterKey) {
    return (
      <UnlockVault
        user={user}
        onUnlocked={(u) => {
          setUser(u);
          setHasMasterKey(true);
        }}
        onLogout={handleLogout}
      />
    );
  }

  return (
    <Dashboard
      user={user}
      wasmReady={wasmReady}
      wasmError={wasmError}
      onLogout={handleLogout}
    />
  );
}
