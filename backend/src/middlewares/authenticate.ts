
import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

import { AppDataSource } from "../config/database";
import { User } from "../modules/auth/entities/user.entity";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET!;

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Bạn chưa đăng nhập"
      });
    }

    const token = authorization.substring(7);

    const payload = jwt.verify(token, ACCESS_SECRET) as jwt.JwtPayload;

    if (!payload.sub) {
      return res.status(401).json({
        success: false,
        message: "Token không hợp lệ"
      });
    }

    const user = await AppDataSource.getRepository(User).findOne({
      where: { id: payload.sub, status: "active" },
      relations: {
        roles: {
          permissions: true
        }
      }
    });

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Tài khoản không tồn tại hoặc đã bị khóa"
      });
    }

    const roles = user.roles.map(role => role.code);

    const permissions = [
      ...new Set(
        user.roles.flatMap(role =>
          role.permissions.map(permission => permission.code)
        )
      )
    ];

    req.auth = {
      userId: user.id,
      username: user.username,
      roles,
      permissions,
      mustChangePassword: user.mustChangePassword
    };

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn"
    });
  }
}
