
import { Router } from "express";
import { residentController } from "./resident.controller";

const router = Router();

router.get("/stats", (req, res) =>
  residentController.getStats(req, res),
);

router.get("/", (req, res) =>
  residentController.findAll(req, res),
);

router.get("/:id", (req, res) =>
  residentController.findById(req, res),
);

router.post("/", (req, res) =>
  residentController.create(req, res),
);

router.patch("/:id", (req, res) =>
  residentController.update(req, res),
);

router.patch("/:id/archive", (req, res) =>
  residentController.archive(req, res),
);

export default router;
