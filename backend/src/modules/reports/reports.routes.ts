import { Router } from "express";
import { ReportsController } from "./reports.controller";
import { authorize } from "../../middlewares/authorize";

const router = Router();
const controller = new ReportsController();

router.get("/catalog", authorize("reports.view"), controller.catalog.bind(controller));
router.post("/preview", authorize("reports.view"), controller.preview.bind(controller));
router.post("/export/csv", authorize("reports.view"), controller.exportCsv.bind(controller));
router.post(
  "/household-classifications",
  authorize("households.update"),
  controller.saveClassification.bind(controller)
);

export default router;
