import { useEffect, useRef, useState } from "react";
import { Users, Lock, User, Eye, EyeOff, Clock, XCircle } from "lucide-react";
import { login, pollLogin } from "../services/auth.service";
import type { AuthUser } from "../types/auth";

interface Props { onLogin: (user: AuthUser) => void; }

export default function LoginPage({ onLogin }: Props) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [pendingToken, setPendingToken] = useState<string | null>(null);
  const [pendingState, setPendingState] = useState<"waiting" | "denied" | "expired">("waiting");
  const polling = useRef(false);

  useEffect(() => {
    if (!pendingToken || pendingState !== "waiting") return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const check = async () => {
      if (!active || polling.current) return;
      polling.current = true;
      try {
        const result = await pollLogin(pendingToken);
        if (!active) return;
        if (result.status === "authenticated") {
          setPendingToken(null);
          onLogin(result.user);
          return;
        }
        if (result.status === "denied") {
          setPendingState("denied");
          return;
        }
      } catch (e: any) {
        if (!active) return;
        if (e.response?.status === 410) setPendingState("expired");
        else setError(e.response?.data?.message || "Không thể kiểm tra trạng thái duyệt.");
      } finally {
        polling.current = false;
      }
      if (active) timer = setTimeout(check, 2500);
    };
    timer = setTimeout(check, 1200);
    return () => { active = false; clearTimeout(timer); };
  }, [pendingToken, pendingState, onLogin]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault(); setError(""); setLoading(true);
    try {
      const result = await login(username, password);
      if (result.status === "authenticated") onLogin(result.user);
      else { setPendingToken(result.pollToken); setPendingState("waiting"); }
    } catch (err: any) {
      setError(err.response?.data?.message || err.message || "Không thể đăng nhập. Vui lòng thử lại.");
    } finally { setLoading(false); }
  }

  function resetLogin() {
    setPendingToken(null); setPendingState("waiting"); setPassword(""); setError("");
  }

  return (
    <div className="login-page">
      <div className="login-decoration"><div className="login-decoration-content">
        <div className="brand-icon large"><Users size={34} /></div>
        <h1>QUẢN LÝ DÂN CƯ</h1>
        <p>Hệ thống quản lý thông tin nhân khẩu và hộ gia đình</p>
        <div className="login-decoration-line" /><span>PHẦN MỀM QUẢN LÝ NỘI BỘ</span>
      </div></div>
      <div className="login-panel">
        {pendingToken ? (
          <div className="login-form login-pending">
            {pendingState === "waiting" ? <Clock size={42} /> : <XCircle size={42} />}
            <span className="eyebrow">XÁC THỰC ĐĂNG NHẬP</span>
            <h2>{pendingState === "waiting" ? "Đang chờ phê duyệt" : pendingState === "denied" ? "Yêu cầu bị từ chối" : "Yêu cầu đã hết hạn"}</h2>
            <p className="muted">{pendingState === "waiting"
              ? "Yêu cầu đăng nhập đã được gửi đến Quản trị viên. Hệ thống sẽ tự động cập nhật khi được duyệt."
              : pendingState === "denied" ? "Quản trị viên đã từ chối yêu cầu đăng nhập này."
              : "Bạn vui lòng đăng nhập lại để tạo yêu cầu mới."}</p>
            {error && <div className="error-message">{error}</div>}
            <button type="button" className="login-button" onClick={resetLogin}>QUAY LẠI ĐĂNG NHẬP</button>
          </div>
        ) : (
          <form className="login-form" onSubmit={handleSubmit}>
            <div className="brand-icon mobile-brand"><Users size={28} /></div>
            <span className="eyebrow">CHÀO MỪNG BẠN</span>
            <h2>Đăng nhập hệ thống</h2>
            <p className="muted">Vui lòng nhập thông tin tài khoản để tiếp tục.</p>
            <label>Tên đăng nhập</label>
            <div className="input-wrapper"><User size={18} /><input value={username} onChange={e => setUsername(e.target.value)} placeholder="Nhập tên đăng nhập" autoComplete="username" required /></div>
            <label>Mật khẩu</label>
            <div className="input-wrapper"><Lock size={18} /><input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="Nhập mật khẩu" autoComplete="current-password" required /><button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>
            {error && <div className="error-message">{error}</div>}
            <button className="login-button" disabled={loading}>{loading ? "ĐANG ĐĂNG NHẬP..." : "ĐĂNG NHẬP"}</button>
            <div className="login-footer">Hệ thống quản lý dân cư nội bộ<br />© 2026 - Bản quyền sử dụng nội bộ</div>
          </form>
        )}
      </div>
    </div>
  );
}
