import { useEffect, useState } from "react";
import Sidebar from "./Sidebar";
import Header from "./Header";
import DashboardPage from "../../pages/DashboardPage";
import type { AuthUser } from "../../types/auth";
import ResidentsPage from "../../pages/ResidentsPage";
import HouseholdsPage from "../../pages/HouseholdsPage";
import ChangesPage from "../../pages/ChangesPage";
import SettingsPage from "../../pages/SettingsPage";
import AccountPage from "../../pages/AccountPage";
import ReportsPage from "../../pages/reports/ReportsPage";

interface Props {
  user: AuthUser;
  onLogout: () => void;
}

const routeByPath: Record<string, string> = {
  "/": "dashboard",
  "/dashboard": "dashboard",
  "/residents": "residents",
  "/households": "households",
  "/changes": "changes",
  "/reports": "reports",
  "/settings": "settings",
  "/account": "account",
};

const pathByRoute: Record<string, string> = {
  dashboard: "/dashboard",
  residents: "/residents",
  households: "/households",
  changes: "/changes",
  reports: "/reports",
  settings: "/settings",
  account: "/account",
};

function getRouteFromLocation() {
  return routeByPath[window.location.pathname.replace(/\/$/, "") || "/"] ?? "dashboard";
}

export default function AppLayout({ user, onLogout }: Props) {
  const [active, setActive] = useState(getRouteFromLocation);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    function handlePopState() {
      setActive(getRouteFromLocation());
    }

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  function navigate(route: string) {
    const nextPath = pathByRoute[route] ?? "/dashboard";
    if (window.location.pathname !== nextPath) {
      window.history.pushState({ route }, "", nextPath);
    }
    setActive(route);
  }

  return (
    <div className="app-layout">
      <Sidebar
        active={active}
        onChange={navigate}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        canAccessSettings={user.roles.includes("ADMIN") || user.permissions.some(p => ["users.view", "users.create", "users.update", "users.lock", "roles.view"].includes(p))}
        canAccessReports={user.roles.includes("ADMIN") || user.permissions.includes("reports.view")}
      />

      <main className="main-area">
        <Header
          user={user}
          onLogout={onLogout}
          onMenuClick={() => setSidebarOpen(true)}
        />

        <div className="main-content">
          {active === "account" ? (
            <AccountPage user={user} />
          ) : active === "dashboard" ? (
              <DashboardPage user={user} />
            ) : active === "residents" ? (
              <ResidentsPage />
            ) : active === "households" ? (
              <HouseholdsPage />
            ) :
              active === "changes" ? (
                <ChangesPage />
              ) : active === "reports" ? (
                <ReportsPage canManageClassifications={user.roles.includes("ADMIN") || user.permissions.includes("households.update")} />
              ) : active === "settings" ? (
                <SettingsPage userId={user.id} permissions={user.permissions} roles={user.roles} />
              ) : (
                <div className="content-card placeholder-page">
                  <h2>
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
