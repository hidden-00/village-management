
import { Request, Response, NextFunction } from "express";
import { DashboardService } from "./dashboard.service";

const dashboardService = new DashboardService();

export class DashboardController {
  async getStats(
    _req: Request,
    res: Response,
    next: NextFunction
  ) {
    try {
      const data = await dashboardService.getStats();

      return res.status(200).json({
        success: true,
        message: "Lấy thống kê dashboard thành công",
        data,
      });
    } catch (error) {
      next(error);
    }
  }
}
