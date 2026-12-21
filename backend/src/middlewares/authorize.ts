
import { Request, Response, NextFunction } from "express";

export function authorize(...requiredPermissions: string[]) {
  return (
    req: Request,
    res: Response,
    next: NextFunction
  ) => {
    if (!req.auth) {
      return res.status(401).json({
        success: false,
        message: "Bạn chưa đăng nhập"
      });
    }

    if (req.auth.roles.includes("ADMIN")) {
      return next();
    }

    const hasAllPermissions = requiredPermissions.every(permission =>
      req.auth!.permissions.includes(permission)
    );

    if (!hasAllPermissions) {
      return res.status(403).json({
        success: false,
        message: "Bạn không có quyền thực hiện chức năng này"
      });
    }

    next();
  };
}
