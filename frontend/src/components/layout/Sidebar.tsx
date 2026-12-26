
import {
  LayoutDashboard,
  Users,
  House,
  ArrowLeftRight,
  FileText,
  Settings,
  ShieldCheck,
  UserRound,
  X
} from "lucide-react";

interface Props {
  active: string;
  onChange: (value: string) => void;
  isOpen: boolean;
  onClose: () => void;
  canAccessSettings: boolean;
  canAccessReports: boolean;
}

const menus = [
  { id: "dashboard", label: "Tổng quan", icon: LayoutDashboard },
  { id: "residents", label: "Quản lý nhân khẩu", icon: Users },
  { id: "households", label: "Quản lý hộ gia đình", icon: House },
  { id: "changes", label: "Biến động dân cư", icon: ArrowLeftRight },
  { id: "reports", label: "Báo cáo thống kê", icon: FileText }
];

export default function Sidebar({
  active,
  onChange,
  isOpen,
  onClose,
  canAccessSettings,
  canAccessReports
}: Props) {
  function selectMenu(id: string) {
    onChange(id);
    onClose();
  }

  return (
    <>
      {isOpen && (
        <button
          className="sidebar-overlay"
          aria-label="Đóng menu"
          onClick={onClose}
        />
      )}

      <aside className={`sidebar ${isOpen ? "sidebar-open" : ""}`}>
        <div className="sidebar-brand">
          <div className="brand-icon">
            <Users size={25} />
          </div>

          <div className="sidebar-brand-text">
            <strong>VILLAGE MANAGER</strong>
            <span>QUẢN LÝ DÂN CƯ</span>
          </div>

          <button
            className="sidebar-close"
            onClick={onClose}
            aria-label="Đóng menu"
          >
            <X size={21} />
          </button>
        </div>

        <div className="sidebar-label">MENU CHÍNH</div>

        <nav>
          {menus.filter(item => item.id !== "reports" || canAccessReports).map(item => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`menu-item ${active === item.id ? "active" : ""}`}
                onClick={() => selectMenu(item.id)}
                title={item.label}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-label">TÀI KHOẢN</div>

          <button
            className={`menu-item ${active === "account" ? "active" : ""}`}
            onClick={() => selectMenu("account")}
          >
            <UserRound size={19} />
            <span>Tài khoản của tôi</span>
          </button>
          
          <div className="sidebar-label">HỆ THỐNG</div>

          {canAccessSettings && <button
            className={`menu-item ${active === "settings" ? "active" : ""}`}
            onClick={() => selectMenu("settings")}
          >
            <Settings size={19} />
            <span>Cài đặt</span>
          </button>}

          <div className="sidebar-version">
            <ShieldCheck size={16} />
            <span>Phiên bản 1.0.0</span>
          </div>
        </div>
      </aside>
    </>
  );
}
