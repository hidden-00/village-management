import { Request, Response } from "express";
import { AuthService } from "./auth.service";

const authService = new AuthService();
const COOKIE_NAME = "village_refresh";
const cookieOptions = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict" as const, path: "/api/v1/auth" };
function setRefreshCookie(res: Response, token: string) {
  const days = Number(process.env.JWT_REFRESH_DAYS || 30);
  res.cookie(COOKIE_NAME, token, { ...cookieOptions, maxAge: days * 86400000 });
}
function clearRefreshCookie(res: Response) { res.clearCookie(COOKIE_NAME, cookieOptions); }
const messageOf = (e: unknown) => e instanceof Error ? e.message : "";

function adminOnly(req: Request, res: Response): boolean {
  if (!req.auth?.roles.includes("ADMIN")) {
    res.status(403).json({ success: false, message: "Chỉ Quản trị viên được thực hiện thao tác này" });
    return false;
  }
  return true;
}

export const authController = {
  async login(req: Request, res: Response) {
    try {
      const { username, password } = req.body || {};
      if (typeof username !== "string" || typeof password !== "string" || !username.trim() || !password) {
        return res.status(400).json({ success: false, message: "Vui lòng nhập tên đăng nhập và mật khẩu" });
      }
      const result = await authService.login(username, password, req.get("user-agent"), req.ip);
      if (result.status === "pending") {
        clearRefreshCookie(res);
        return res.status(202).json({ success: true, status: "pending", message: "Yêu cầu đăng nhập đang chờ Quản trị viên duyệt", data: { pollToken: result.pollToken, sessionId: result.sessionId } });
      }
      setRefreshCookie(res, result.refreshToken);
      return res.json({ success: true, status: "authenticated", message: "Đăng nhập thành công", data: { accessToken: result.accessToken, user: result.user } });
    } catch (e) {
      const code = messageOf(e);
      if (code === "ACCOUNT_DISABLED") return res.status(403).json({ success: false, message: "Tài khoản đã bị khóa hoặc vô hiệu hóa" });
      if (code === "INVALID_CREDENTIALS") return res.status(401).json({ success: false, message: "Tên đăng nhập hoặc mật khẩu không chính xác" });
      console.error("Login error:", e);
      return res.status(500).json({ success: false, message: "Không thể đăng nhập lúc này" });
    }
  },

  async pollLogin(req: Request, res: Response) {
    try {
      const { pollToken } = req.body || {};
      if (typeof pollToken !== "string") return res.status(400).json({ success: false, message: "Mã kiểm tra không hợp lệ" });
      const result = await authService.pollLogin(pollToken, req.get("user-agent"), req.ip);
      if (result.status !== "authenticated") return res.json({ success: true, status: result.status });
      setRefreshCookie(res, result.refreshToken);
      return res.json({ success: true, status: "authenticated", data: { accessToken: result.accessToken, user: result.user } });
    } catch (e) {
      const code = messageOf(e);
      if (code === "POLL_EXPIRED" || code === "INVALID_POLL_TOKEN") return res.status(410).json({ success: false, message: "Yêu cầu đăng nhập đã hết hạn. Vui lòng đăng nhập lại." });
      if (code === "ACCOUNT_DISABLED") return res.status(403).json({ success: false, message: "Tài khoản đã bị khóa hoặc vô hiệu hóa" });
      return res.status(400).json({ success: false, message: "Yêu cầu đăng nhập không còn hợp lệ" });
    }
  },

  async refresh(req: Request, res: Response) {
    try {
      const raw = req.cookies?.[COOKIE_NAME];
      if (!raw) return res.status(401).json({ success: false, message: "Không tìm thấy phiên đăng nhập" });
      const result = await authService.refresh(raw, req.get("user-agent"), req.ip);
      setRefreshCookie(res, result.refreshToken);
      return res.json({ success: true, data: { accessToken: result.accessToken, user: result.user } });
    } catch (e) {
      const code = messageOf(e);
      // Không xóa cookie khi refresh lỗi tạm thời hoặc request cũ đến muộn.
      // Chỉ client chủ động đăng xuất mới xóa cookie; lỗi xác thực trả 401.
      if (["INVALID_REFRESH_TOKEN", "ACCOUNT_DISABLED"].includes(code)) {
        return res.status(401).json({ success: false, code: "SESSION_REVOKED", message: "Phiên đăng nhập đã hết hạn hoặc không hợp lệ" });
      }
      console.error("Refresh error:", e);
      return res.status(500).json({ success: false, message: "Không thể làm mới phiên đăng nhập" });
    }
  },

  async logout(req: Request, res: Response) {
    try {
      await authService.logout(req.cookies?.[COOKIE_NAME], req.auth?.sessionId);
      clearRefreshCookie(res);
      return res.json({ success: true, message: "Đã đăng xuất" });
    } catch (e) {
      console.error("Logout error:", e);
      return res.status(500).json({ success: false, message: "Không thể đăng xuất" });
    }
  },

  async changePassword(req: Request, res: Response) {
    try {
      const { currentPassword, newPassword } = req.body || {};
      if (typeof currentPassword !== "string" || typeof newPassword !== "string" || !currentPassword || !newPassword)
        return res.status(400).json({ success: false, message: "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới" });
      await authService.changePassword(req.auth!.userId, currentPassword, newPassword);
      return res.json({ success: true, message: "Đổi mật khẩu thành công" });
    } catch (e) {
      const code = messageOf(e);
      if (code === "INVALID_CURRENT_PASSWORD") return res.status(400).json({ success: false, message: "Mật khẩu hiện tại không chính xác" });
      if (code === "PASSWORD_TOO_SHORT") return res.status(400).json({ success: false, message: "Mật khẩu mới phải có ít nhất 8 ký tự" });
      return res.status(500).json({ success: false, message: "Không thể đổi mật khẩu lúc này" });
    }
  },

  async me(req: Request, res: Response) {
    const user = await authService.getCurrentUser(req.auth!.userId);
    if (!user) return res.status(401).json({ success: false, message: "Tài khoản không tồn tại hoặc đã bị khóa" });
    return res.json({ success: true, data: user });
  },

  async pendingRequests(req: Request, res: Response) {
    if (!adminOnly(req, res)) return;
    return res.json({ success: true, data: await authService.listLoginRequests() });
  },
  async sessions(req: Request, res: Response) {
    if (!adminOnly(req, res)) return;
    return res.json({ success: true, data: await authService.listSessions() });
  },
  async approve(req: Request, res: Response) {
    if (!adminOnly(req, res)) return;
    try { await authService.approveLogin(String(req.params.id), req.auth!.userId); return res.json({ success: true, message: "Đã duyệt yêu cầu đăng nhập" }); }
    catch (e) { return res.status(400).json({ success: false, message: messageOf(e) === "ACCOUNT_DISABLED" ? "Tài khoản đã bị khóa hoặc vô hiệu hóa" : "Yêu cầu không còn chờ duyệt" }); }
  },
  async deny(req: Request, res: Response) {
    if (!adminOnly(req, res)) return;
    try { await authService.denyLogin(String(req.params.id), req.auth!.userId); return res.json({ success: true, message: "Đã từ chối yêu cầu đăng nhập" }); }
    catch { return res.status(400).json({ success: false, message: "Yêu cầu không còn chờ duyệt" }); }
  },
  async revokeSession(req: Request, res: Response) {
    if (!adminOnly(req, res)) return;
    try { await authService.revokeSession(String(req.params.id), req.auth!.userId); return res.json({ success: true, message: "Đã thu hồi phiên đăng nhập" }); }
    catch { return res.status(404).json({ success: false, message: "Không tìm thấy phiên hợp lệ" }); }
  }
};
