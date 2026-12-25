import { useState, type FormEvent } from "react";
import { KeyRound, ShieldCheck } from "lucide-react";
import { changeMyPassword } from "../services/settings.service";
import { refreshSession } from "../services/auth.service";
import type { AuthUser } from "../types/auth";
import "./ForcePasswordPage.css";

export default function ForcePasswordPage({user,onComplete}:{user:AuthUser;onComplete:(user:AuthUser)=>void}){
 const [current,setCurrent]=useState("");const [next,setNext]=useState("");const [confirm,setConfirm]=useState("");const [error,setError]=useState("");const [saving,setSaving]=useState(false);
 async function submit(e:FormEvent){e.preventDefault();setError("");if(next.length<8){setError("Mật khẩu mới phải có ít nhất 8 ký tự.");return;}if(next!==confirm){setError("Mật khẩu xác nhận không khớp.");return;}setSaving(true);try{await changeMyPassword(current,next);const updated=await refreshSession();onComplete(updated);}catch(e){const x=e as {response?:{data?:{message?:string}}};setError(x.response?.data?.message||"Không thể đổi mật khẩu. Vui lòng thử lại.");}finally{setSaving(false);}}
 return <main className="force-password-page"><form className="force-password-card" onSubmit={submit}><div className="force-password-icon"><ShieldCheck size={27}/></div><div className="force-password-kicker">BẢO MẬT TÀI KHOẢN</div><h1>Đổi mật khẩu lần đầu</h1><p>Xin chào <strong>{user.fullName}</strong>. Vì lý do bảo mật, bạn cần đổi mật khẩu khởi tạo trước khi sử dụng hệ thống.</p><label>Mật khẩu hiện tại<input type="password" required autoComplete="current-password" value={current} onChange={e=>setCurrent(e.target.value)}/></label><label>Mật khẩu mới<input type="password" required minLength={8} autoComplete="new-password" value={next} onChange={e=>setNext(e.target.value)}/></label><label>Nhập lại mật khẩu mới<input type="password" required minLength={8} autoComplete="new-password" value={confirm} onChange={e=>setConfirm(e.target.value)}/></label>{error&&<div className="force-password-error">{error}</div>}<button disabled={saving}><KeyRound size={16}/>{saving?"Đang cập nhật...":"Xác nhận đổi mật khẩu"}</button><small>Mật khẩu mới cần có ít nhất 8 ký tự.</small></form></main>;
}
