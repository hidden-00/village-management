
import {
  Users,
  House,
  UserPlus,
  ArrowLeftRight,
  CalendarDays,
  TrendingUp
} from "lucide-react";

import type { AuthUser } from "../types/auth";

interface Props {
  user: AuthUser;
}

export default function DashboardPage({ user }: Props) {
  const stats = [
    {
      title: "Tổng nhân khẩu",
      value: "--",
      detail: "Số nhân khẩu hiện có",
      icon: Users,
      color: "blue"
    },
    {
      title: "Tổng hộ gia đình",
      value: "--",
      detail: "Số hộ đang quản lý",
      icon: House,
      color: "green"
    },
    {
      title: "Nhân khẩu mới",
      value: "--",
      detail: "Trong tháng hiện tại",
      icon: UserPlus,
      color: "orange"
    },
    {
      title: "Biến động dân cư",
      value: "--",
      detail: "Trong tháng hiện tại",
      icon: ArrowLeftRight,
      color: "purple"
    }
  ];

  return (
    <div className="dashboard">
      <div className="page-heading">
        <div>
          <span className="eyebrow">TỔNG QUAN HỆ THỐNG</span>
          <h1>Dashboard</h1>
          <p>Xin chào, {user.fullName}. Chúc bạn một ngày làm việc hiệu quả.</p>
        </div>
        <div className="date-chip">
          <CalendarDays size={17} />
          {new Date().toLocaleDateString("vi-VN")}
        </div>
      </div>

      <div className="stats-grid">
        {stats.map(item => {
          const Icon = item.icon;

          return (
            <div className="stat-card" key={item.title}>
              <div className={`stat-icon ${item.color}`}>
                <Icon size={23} />
              </div>
              <p>{item.title}</p>
              <h2>{item.value}</h2>
              <span>{item.detail}</span>
            </div>
          );
        })}
      </div>

      <div className="dashboard-grid">
        <div className="content-card">
          <div className="card-heading">
            <div>
              <h3>Tình hình dân cư</h3>
              <p>Tổng quan dữ liệu quản lý</p>
            </div>
            <TrendingUp size={21} />
          </div>

          <div className="empty-chart">
            <Users size={38} />
            <p>Chưa có dữ liệu thống kê</p>
            <span>
              Số liệu sẽ được cập nhật khi kết nối API thống kê.
            </span>
          </div>
        </div>

        <div className="content-card">
          <h3>Thông tin tài khoản</h3>
          <p className="muted">Thông tin người đang đăng nhập</p>

          <div className="profile-info">
            <div className="avatar">
              {user.fullName.charAt(0).toUpperCase()}
            </div>
            <div>
              <strong>{user.fullName}</strong>
              <span>{user.username}</span>
            </div>
          </div>

          <div className="profile-row">
            <span>Vai trò</span>
            <strong>{user.roles.join(", ") || "Chưa phân quyền"}</strong>
          </div>

          <div className="profile-row">
            <span>Trạng thái</span>
            <span className="status-active">Đang hoạt động</span>
          </div>
        </div>
      </div>
    </div>
  );
}
