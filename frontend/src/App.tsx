
import { useEffect, useState } from "react";
import LoginPage from "./pages/LoginPage";
import AppLayout from "./components/layout/AppLayout";
import {
  refreshSession,
  logout
} from "./services/auth.service";
import type { AuthUser } from "./types/auth";
import ForcePasswordPage from "./pages/ForcePasswordPage";

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    refreshSession()
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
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
