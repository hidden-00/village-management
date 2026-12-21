
import { Router, Request, Response } from "express";
import { AppDataSource } from "../../config/database";

const router = Router();

router.get("/", async (_req: Request, res: Response) => {
  const databaseConnected = AppDataSource.isInitialized;

  return res.status(databaseConnected ? 200 : 503).json({
    success: databaseConnected,
    message: databaseConnected
      ? "Village Management API is running"
      : "Database is not connected",
    data: {
      api: "online",
      database: databaseConnected ? "connected" : "disconnected",
      timestamp: new Date().toISOString()
    }
  });
});

export default router;
