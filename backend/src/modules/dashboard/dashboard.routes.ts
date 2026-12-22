
import { Router } from "express";
import { DashboardController } from "./dashboard.controller";

const router = Router();
const dashboardController = new DashboardController();

router.get("/stats", (req, res, next) =>
  dashboardController.getStats(req, res, next)
);

export default router;
