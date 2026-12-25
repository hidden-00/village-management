
import { Router } from "express";
import { DashboardController } from "./dashboard.controller";
import { authorize } from "../../middlewares/authorize";

const router = Router();
const dashboardController = new DashboardController();

router.get(
  "/stats",
  authorize("dashboard.view"),
  (req, res, next) =>
    dashboardController.getStats(req, res, next)
);

export default router;
