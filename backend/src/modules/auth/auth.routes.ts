import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authController } from "./auth.controller";
import { authenticate } from "../../middlewares/authenticate";

const router = Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-8", legacyHeaders: false,
  message: { success: false, message: "Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau 15 phút." }
});
const pollLimiter = rateLimit({
  windowMs: 60 * 1000, limit: 60, standardHeaders: "draft-8", legacyHeaders: false,
  message: { success: false, message: "Đang kiểm tra trạng thái quá thường xuyên. Vui lòng chờ một chút." }
});
router.post("/login", loginLimiter, authController.login);
router.post("/login/poll", pollLimiter, authController.pollLogin);
router.post("/refresh", authController.refresh);
router.post("/logout", authController.logout);
router.get("/me", authenticate, authController.me);
router.patch("/password", authenticate, authController.changePassword);
router.get("/login-requests", authenticate, authController.pendingRequests);
router.get("/sessions", authenticate, authController.sessions);
router.post("/sessions/:id/approve", authenticate, authController.approve);
router.post("/sessions/:id/deny", authenticate, authController.deny);
router.delete("/sessions/:id", authenticate, authController.revokeSession);
export default router;
