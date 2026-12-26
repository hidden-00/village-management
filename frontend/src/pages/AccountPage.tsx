import { useState, type FormEvent } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import type { AuthUser } from "../types/auth";
import { changeMyPassword } from "../services/settings.service";
import "./AccountPage.css";

export default function AccountPage({ user }: { user: AuthUser }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (next.length < 8) return setError("Mật khẩu mới phải có ít nhất 8 ký tự.");
    if (next !== confirm) return setError("Mật khẩu xác nhận không khớp.");
    if (current === next) return setError("Mật khẩu mới phải khác mật khẩu hiện tại.");
    setSaving(true);
    try {
      await changeMyPassword(current, next);
      setCurrent(""); setNext(""); setConfirm("");
      setNotice("Đổi mật khẩu thành công.");
    } catch (e) {
      const x = e as { response?: { data?: { message?: string } } };
      setError(x.response?.data?.message || "Không thể đổi mật khẩu. Vui lòng thử lại.");
    } finally { setSaving(false); }
  }

  return <div className="account-page">
    <div className="account-heading"><div><span>THÔNG TIN CÁ NHÂN</span><h1>Tài khoản của tôi</h1><p>Quản lý thông tin và bảo mật tài khoản đăng nhập.</p></div></div>
    <section className="account-card">
      <div className="account-user"><div className="account-avatar">{user.fullName.charAt(0).toUpperCase()}</div><div><h2>{user.fullName}</h2><p>@{user.username}</p><small>{user.roles.join(", ") || "Người dùng"}</small></div></div>
    </section>
    <section className="account-card">
      <div className="account-section-title"><div className="account-icon"><ShieldCheck size={20}/></div><div><h2>Đổi mật khẩu</h2><p>Đổi mật khẩu của chính tài khoản đang đăng nhập. Không cần quyền quản trị viên.</p></div></div>
      <form className="account-password-form" onSubmit={submit}>
        <label>Mật khẩu hiện tại<input type="password" autoComplete="current-password" required value={current} onChange={e=>setCurrent(e.target.value)}/></label>
        <label>Mật khẩu mới<input type="password" autoComplete="new-password" required minLength={8} value={next} onChange={e=>setNext(e.target.value)}/><small>Tối thiểu 8 ký tự.</small></label>
        <label>Nhập lại mật khẩu mới<input type="password" autoComplete="new-password" required minLength={8} value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>
        {error && <div className="account-message error">{error}</div>}
        {notice && <div className="account-message success">{notice}</div>}
        <button disabled={saving}><KeyRound size={16}/>{saving ? "Đang cập nhật..." : "Cập nhật mật khẩu"}</button>
      </form>
    </section>
  </div>;
}
