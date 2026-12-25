
import { Router } from "express";
import rateLimit from "express-rate-limit";

import { authController } from "./auth.controller";
import { authenticate } from "../../middlewares/authenticate";

const router = Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau 15 phút."
  }
});

router.post("/login", loginLimiter, authController.login);

router.post("/refresh", authController.refresh);

router.post("/logout", authController.logout);

router.get("/me", authenticate, authController.me);
router.patch("/password", authenticate, authController.changePassword);

export default router;
