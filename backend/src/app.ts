
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";

import healthRoute from "./modules/health/health.route";

const app = express();

app.disable("x-powered-by");

app.use(helmet());
app.use(compression());

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173"
  })
);

app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

app.get("/api/v1", (_req, res) => {
  res.json({
    success: true,
    message: "Village Management API",
    version: "1.0.0"
  });
});

app.use("/api/v1/health", healthRoute);

export default app;
