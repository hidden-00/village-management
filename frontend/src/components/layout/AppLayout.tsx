
import { useState } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import DashboardPage from "../../pages/DashboardPage";
import type { AuthUser } from "../../types/auth";

interface Props {
  user: AuthUser;
  onLogout: () => void;
}

export default function AppLayout({ user, onLogout }: Props) {
  const [active, setActive] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="app-layout">
      <Sidebar
        active={active}
        onChange={setActive}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="main-area">
        <Header
          user={user}
          onLogout={onLogout}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <div className="main-content">
          {active === "dashboard" ? (
            <DashboardPage user={user} />
          ) : (
            <div className="content-card placeholder-page">
              <h2>
                {active === "residents" && "Quản lý nhân khẩu"}
                {active === "households" && "Quản lý hộ gia đình"}
                {active === "changes" && "Biến động dân cư"}
                {active === "reports" && "Báo cáo thống kê"}
                {active === "settings" && "Cài đặt hệ thống"}
              </h2>
              <p>Module đang trong quá trình phát triển.</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
