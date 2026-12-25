
import { Router } from "express";
import { householdChangeController } from "./household-change.controller";
import { authorize } from "../../middlewares/authorize";

const router = Router();

router.get(
  "/",
  authorize("changes.view"),
  (req, res) =>
    householdChangeController.getAll(req, res)
);

router.get(
  "/:id",
  authorize("changes.view"),
  (req, res) =>
    householdChangeController.getById(req, res)
);

export default router;
