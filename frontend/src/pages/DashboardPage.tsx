import { useEffect, useMemo, useState } from "react";
import {
  Users,
  House,
  UserPlus,
  ArrowLeftRight,
  CalendarDays,
  TrendingUp,
} from "lucide-react";

import type { AuthUser } from "../types/auth";
import { getDashboardStats, type DashboardStats } from "../services/dashboard.service";

interface Props {
  user: AuthUser;
}

const emptyStats: DashboardStats = {
  totalResidents: 0,
  totalHouseholds: 0,
  newResidentsThisMonth: 0,
  residentChangesThisMonth: 0,
  gender: [],
};

function getErrorMessage(error: unknown) {
  if (typeof error === "object" && error !== null && "response" in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    if (response?.data?.message) return response.data.message;
  }
  return "Không thể tải số liệu tổng quan. Vui lòng thử tải lại.";
}

export default function DashboardPage({ user }: Props) {
  const [stats, setStats] = useState<DashboardStats>(emptyStats);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadStats() {
    setLoading(true);
    setError("");
    try {
      const result = await getDashboardStats();
      setStats({ ...emptyStats, ...result });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStats();
  }, []);

  const genderStats = useMemo(() => {
    const gender = Array.isArray(stats.gender) ? stats.gender : [];
    const male = Number(gender.find((item) => item.value === "male")?.count) || 0;
    const female = Number(gender.find((item) => item.value === "female")?.count) || 0;
    const other = Number(gender.find((item) => item.value === "other")?.count) || 0;
    const total = male + female + other;
    return [
      { label: "Nam", count: male, percent: total ? (male / total) * 100 : 0 },
      { label: "Nữ", count: female, percent: total ? (female / total) * 100 : 0 },
      { label: "Khác / Chưa xác định", count: other, percent: total ? (other / total) * 100 : 0 },
    ];
  }, [stats.gender]);

  const cards = [
    {
      title: "Tổng nhân khẩu",
      value: stats.totalResidents,
      detail: "Số nhân khẩu hiện có",
      icon: Users,
      color: "blue",
    },
    {
      title: "Tổng hộ gia đình",
      value: stats.totalHouseholds,
      detail: "Số hộ đang quản lý",
      icon: House,
      color: "green",
    },
    {
      title: "Nhân khẩu mới",
      value: stats.newResidentsThisMonth,
      detail: "Trong tháng hiện tại",
      icon: UserPlus,
      color: "orange",
    },
    {
      title: "Biến động dân cư",
      value: stats.residentChangesThisMonth,
      detail: "Trong tháng hiện tại",
      icon: ArrowLeftRight,
      color: "purple",
    },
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

      {error && (
        <div className="dashboard-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => void loadStats()}>Thử lại</button>
        </div>
      )}

      <div className="stats-grid">
        {cards.map((item) => {
          const Icon = item.icon;
          return (
            <div className="stat-card" key={item.title}>
              <div className={`stat-icon ${item.color}`}>
                <Icon size={23} />
              </div>
              <p>{item.title}</p>
              <h2>{loading ? "..." : Number(item.value || 0).toLocaleString("vi-VN")}</h2>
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
              <p>Thống kê nhân khẩu theo giới tính</p>
            </div>
            <TrendingUp size={21} />
          </div>

          <div className="dashboard-demographics">
            {loading ? (
              <p className="dashboard-muted">Đang tải số liệu...</p>
            ) : genderStats.every((item) => item.count === 0) ? (
              <p className="dashboard-muted">Chưa có dữ liệu thống kê giới tính.</p>
            ) : (
              genderStats.map((item) => (
                <div className="dashboard-demographic-row" key={item.label}>
                  <div className="dashboard-demographic-label">
                    <span>{item.label}</span>
                    <strong>{item.count.toLocaleString("vi-VN")}</strong>
                  </div>
                  <div className="dashboard-progress-track">
                    <div className="dashboard-progress-value" style={{ width: `${item.percent}%` }} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="content-card">
          <h3>Thông tin tài khoản</h3>
          <p className="muted">Thông tin người đang đăng nhập</p>

          <div className="profile-info">
            <div className="avatar">{user.fullName.charAt(0).toUpperCase()}</div>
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
