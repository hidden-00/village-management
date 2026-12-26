
import { useEffect, useState } from "react";
import LoginPage from "./pages/LoginPage";
import AppLayout from "./components/layout/AppLayout";
import {
  refreshSession,
  logout
} from "./services/auth.service";
import type { AuthUser } from "./types/auth";
import ForcePasswordPage from "./pages/ForcePasswordPage";
import api from "./services/api";

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    refreshSession()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  // Kiểm tra phiên định kỳ để tab đang mở tự đăng xuất sau khi bị thu hồi.
  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(() => {
      api.get("/auth/me").catch(() => {
        // Axios interceptor sẽ xử lý refresh hoặc phát sự kiện hết phiên.
      });
    }, 30000);
    return () => window.clearInterval(timer);
  }, [user?.id]);

  useEffect(() => {
    function handleSessionExpired() {
      setUser(null);
    }

    window.addEventListener(
      "auth:session-expired",
      handleSessionExpired
    );

    return () => {
      window.removeEventListener(
        "auth:session-expired",
        handleSessionExpired
      );
    };
  }, []);

  async function handleLogout() {
    await logout();
    setUser(null);
  }

  if (loading) {
    return <div className="loading-screen">Đang tải hệ thống...</div>;
  }

  if (!user) {
    return <LoginPage onLogin={setUser} />;
  }

  if (user.mustChangePassword) {
    return <ForcePasswordPage user={user} onComplete={setUser} />;
  }

  return <AppLayout user={user} onLogout={handleLogout} />;
}
