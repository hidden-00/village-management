
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import cookieParser from "cookie-parser";
import authRoutes from "./modules/auth/auth.routes";
import residentRoutes from "./modules/residents/resident.routes";
import dashboardRoutes from "./modules/dashboard/dashboard.routes";
import householdRoutes from "./modules/households/household.routes";
import householdChangeRoutes from "./modules/household-changes/household-change.routes";
import settingsRoutes from "./modules/settings/settings.routes";
import reportsRoutes from "./modules/reports/reports.routes";

import healthRoute from "./modules/health/health.route";
import { authenticate } from "./middlewares/authenticate";

const app = express();
app.use("/api", (_req, res, next) => {
  res.setHeader(
    "Cache-Control",
    "no-store, no-cache, must-revalidate, proxy-revalidate"
  );
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
});

app.disable("x-powered-by");

app.use(helmet());
app.use(compression());

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.use(
  cors({
    origin: process.env.FRONTEND_URL,
    credentials: true
  })
);

app.use(cookieParser());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/health", healthRoute);

app.use("/api/v1", authenticate);
app.use("/api/v1", (req, res, next) => {
  if (req.auth?.mustChangePassword) {
    return res.status(403).json({
      success: false,
      code: "PASSWORD_CHANGE_REQUIRED",
      message: "Bạn phải đổi mật khẩu trước khi tiếp tục sử dụng hệ thống"
    });
  }
  next();
});

app.get("/api/v1", (_req, res) => {
  res.json({
    success: true,
    message: "Village Management API",
    version: "1.0.0"
  });
});

app.use("/api/v1/dashboard", dashboardRoutes);
app.use("/api/v1/residents", residentRoutes);
app.use("/api/v1/households", householdRoutes);
app.use("/api/v1/changes", householdChangeRoutes);
app.use("/api/v1/settings", settingsRoutes);
app.use("/api/v1/reports", reportsRoutes);

export default app;
