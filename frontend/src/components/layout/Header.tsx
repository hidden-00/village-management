
import { Bell, LogOut, Menu } from "lucide-react";
import type { AuthUser } from "../../types/auth";

interface Props {
  user: AuthUser;
  onLogout: () => void;
  onMenuClick: () => void;
}

export default function Header({
  user,
  onLogout,
  onMenuClick
}: Props) {
  return (
    <header className="top-header">
      <div className="header-left">
        <button
          className="mobile-menu-button"
          onClick={onMenuClick}
          aria-label="Mở menu"
        >
          <Menu size={22} />
        </button>

        <div className="header-breadcrumb">
          Hệ thống <span>/</span> Quản lý dân cư
        </div>
      </div>

      <div className="header-actions">
        <button className="icon-button" title="Thông báo">
          <Bell size={20} />
        </button>

        <div className="header-user">
          <div className="avatar small">
            {user.fullName.charAt(0).toUpperCase()}
          </div>

          <div className="header-user-info">
            <strong>{user.fullName}</strong>
            <span>{user.roles.join(", ") || "Người dùng"}</span>
          </div>
        </div>

        <button
          className="logout-button"
          onClick={onLogout}
          title="Đăng xuất"
          aria-label="Đăng xuất"
        >
          <LogOut size={19} />
        </button>
      </div>
    </header>
  );
}
