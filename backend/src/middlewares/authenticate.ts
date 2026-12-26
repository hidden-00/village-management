import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { AppDataSource } from "../config/database";
import { User } from "../modules/auth/entities/user.entity";
import { LoginSession } from "../modules/auth/entities/login-session.entity";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;

export async function authenticate(req: Request, res: Response, next: NextFunction) {
  try {
    const authorization = req.headers.authorization;
    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({ success: false, message: "Bạn chưa đăng nhập" });
    }
    const payload = jwt.verify(authorization.substring(7), ACCESS_SECRET) as jwt.JwtPayload;
    if (!payload.sub || !payload.sid || typeof payload.sub !== "string" || typeof payload.sid !== "string") {
      return res.status(401).json({ success: false, message: "Token không hợp lệ" });
    }

    const session = await AppDataSource.getRepository(LoginSession).findOne({
      where: { id: payload.sid, userId: payload.sub, status: "active" }
    });
    if (!session || session.expiresAt <= new Date()) {
      return res.status(401).json({ success: false, code: "SESSION_REVOKED", message: "Phiên đăng nhập đã bị thu hồi hoặc hết hạn" });
    }

    const user = await AppDataSource.getRepository(User).findOne({
      where: { id: payload.sub, status: "active" },
      relations: { roles: { permissions: true } }
    });
    if (!user) return res.status(401).json({ success: false, message: "Tài khoản không tồn tại hoặc đã bị khóa" });

    const roles = user.roles.map(role => role.code);
    const permissions = [...new Set(user.roles.flatMap(role => role.permissions.map(permission => permission.code)))];
    req.auth = {
      userId: user.id, sessionId: session.id, username: user.username,
      roles, permissions, mustChangePassword: user.mustChangePassword
    };

    // Activity metadata is informational; authentication does not depend on this write.
    void AppDataSource.getRepository(LoginSession).update({ id: session.id, status: "active" }, { lastActiveAt: new Date() }).catch(() => undefined);
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn" });
  }
}
