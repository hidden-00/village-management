
import { Request, Response } from "express";
import { AuthService } from "./auth.service";

const authService = new AuthService();

const COOKIE_NAME = "village_refresh";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict" as const,
  path: "/api/v1/auth"
};

function setRefreshCookie(res: Response, token: string) {
  const days = Number(process.env.JWT_REFRESH_DAYS || 30);

  res.cookie(COOKIE_NAME, token, {
    ...cookieOptions,
    maxAge: days * 24 * 60 * 60 * 1000
  });
}

function clearRefreshCookie(res: Response) {
  res.clearCookie(COOKIE_NAME, cookieOptions);
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "";
}

export const authController = {
  async login(req: Request, res: Response) {
    try {
      const { username, password } = req.body;

      if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        !username.trim() ||
        !password
      ) {
        return res.status(400).json({
          success: false,
          message: "Vui lòng nhập tên đăng nhập và mật khẩu"
        });
      }

      const result = await authService.login(
        username,
        password,
        req.get("user-agent"),
        req.ip
      );

      setRefreshCookie(res, result.refreshToken);

      return res.json({
        success: true,
        message: "Đăng nhập thành công",
        data: {
          accessToken: result.accessToken,
          user: result.user
        }
      });
    } catch (error) {
      const message = getErrorMessage(error);

      if (message === "ACCOUNT_DISABLED") {
        return res.status(403).json({
          success: false,
          message: "Tài khoản đã bị khóa hoặc vô hiệu hóa"
        });
      }

      if (message === "INVALID_CREDENTIALS") {
        return res.status(401).json({
          success: false,
          message: "Tên đăng nhập hoặc mật khẩu không chính xác"
        });
      }

      console.error("Login error:", error);

      return res.status(500).json({
        success: false,
        message: "Không thể đăng nhập lúc này"
      });
    }
  },

  async refresh(req: Request, res: Response) {
    try {
      const rawToken = req.cookies?.[COOKIE_NAME];

      if (!rawToken) {
        return res.status(401).json({
          success: false,
          message: "Không tìm thấy phiên đăng nhập"
        });
      }

      const result = await authService.refresh(
        rawToken,
        req.get("user-agent"),
        req.ip
      );

      setRefreshCookie(res, result.refreshToken);

      return res.json({
        success: true,
        message: "Làm mới phiên đăng nhập thành công",
        data: {
          accessToken: result.accessToken,
          user: result.user
        }
      });
    } catch (error) {
      clearRefreshCookie(res);

      const message = getErrorMessage(error);

      if (
        message === "INVALID_REFRESH_TOKEN" ||
        message === "ACCOUNT_DISABLED"
      ) {
        return res.status(401).json({
          success: false,
          message: "Phiên đăng nhập đã hết hạn hoặc không hợp lệ"
        });
      }

      console.error("Refresh error:", error);

      return res.status(500).json({
        success: false,
        message: "Không thể làm mới phiên đăng nhập"
      });
    }
  },

  async logout(req: Request, res: Response) {
    try {
      const rawToken = req.cookies?.[COOKIE_NAME];

      await authService.logout(rawToken);
      clearRefreshCookie(res);

      return res.json({
        success: true,
        message: "Đã đăng xuất"
      });
    } catch (error) {
      console.error("Logout error:", error);

      return res.status(500).json({
        success: false,
        message: "Không thể đăng xuất"
      });
    }
  },

  async changePassword(req: Request, res: Response) {
    try {
      const { currentPassword, newPassword } = req.body || {};
      if (typeof currentPassword !== "string" || typeof newPassword !== "string" || !currentPassword || !newPassword) {
        return res.status(400).json({ success: false, message: "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới" });
      }
      await authService.changePassword(req.auth!.userId, currentPassword, newPassword);
      return res.json({ success: true, message: "Đổi mật khẩu thành công" });
    } catch (error) {
      const code = getErrorMessage(error);
      if (code === "INVALID_CURRENT_PASSWORD") return res.status(400).json({ success: false, message: "Mật khẩu hiện tại không chính xác" });
      if (code === "PASSWORD_TOO_SHORT") return res.status(400).json({ success: false, message: "Mật khẩu mới phải có ít nhất 8 ký tự" });
      return res.status(500).json({ success: false, message: "Không thể đổi mật khẩu lúc này" });
    }
  },

  async me(req: Request, res: Response) {
    try {
      const userId = req.auth?.userId;

      if (!userId) {
        return res.status(401).json({
          success: false,
          message: "Bạn chưa đăng nhập"
        });
      }

      const user = await authService.getCurrentUser(userId);

      if (!user) {
        return res.status(401).json({
          success: false,
          message: "Tài khoản không tồn tại hoặc đã bị khóa"
        });
      }

      return res.json({
        success: true,
        data: user
      });
    } catch (error) {
      console.error("Get current user error:", error);

      return res.status(500).json({
        success: false,
        message: "Không thể lấy thông tin tài khoản"
      });
    }
  }
};
