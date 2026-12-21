
import { useState } from "react";
import { Users, Lock, User, Eye, EyeOff } from "lucide-react";
import { login } from "../services/auth.service";
import type { AuthUser } from "../types/auth";

interface Props {
  onLogin: (user: AuthUser) => void;
}

export default function LoginPage({ onLogin }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const user = await login(username, password);
      onLogin(user);
    } catch (err: any) {
      setError(
        err.response?.data?.message || "Không thể đăng nhập. Vui lòng thử lại."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login-page">
      <div className="login-decoration">
        <div className="login-decoration-content">
          <div className="brand-icon large">
            <Users size={34} />
          </div>
          <h1>QUẢN LÝ DÂN CƯ</h1>
          <p>Hệ thống quản lý thông tin nhân khẩu và hộ gia đình</p>
          <div className="login-decoration-line" />
          <span>PHẦN MỀM QUẢN LÝ NỘI BỘ</span>
        </div>
      </div>

      <div className="login-panel">
        <form className="login-form" onSubmit={handleSubmit}>
          <div className="brand-icon mobile-brand">
            <Users size={28} />
          </div>

          <span className="eyebrow">CHÀO MỪNG BẠN</span>
          <h2>Đăng nhập hệ thống</h2>
          <p className="muted">
            Vui lòng nhập thông tin tài khoản để tiếp tục.
          </p>

          <label>Tên đăng nhập</label>
          <div className="input-wrapper">
            <User size={18} />
            <input
              value={username}
              onChange={e => setUsername(e.target.value)}
              placeholder="Nhập tên đăng nhập"
              autoComplete="username"
              required
            />
          </div>

          <label>Mật khẩu</label>
          <div className="input-wrapper">
            <Lock size={18} />
            <input
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Nhập mật khẩu"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="password-toggle"
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>

          {error && <div className="error-message">{error}</div>}

          <button className="login-button" disabled={loading}>
            {loading ? "ĐANG ĐĂNG NHẬP..." : "ĐĂNG NHẬP"}
          </button>

          <div className="login-footer">
            Hệ thống quản lý dân cư nội bộ
            <br />
            © 2026 - Bản quyền sử dụng nội bộ
          </div>
        </form>
      </div>
    </div>
  );
}
