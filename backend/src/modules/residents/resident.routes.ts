
import { Request, Router } from "express";
import { residentController } from "./resident.controller";
import { authorize } from "../../middlewares/authorize";

const router = Router();

// Xuất danh sách nhân khẩu ra Excel
router.get("/export/excel", authorize("residents.view"), (req, res) =>
  residentController.exportExcel(req, res)
);

// Thống kê nhân khẩu
router.get(
  "/stats",
  authorize("residents.view"),
  (req, res) => residentController.getStats(req, res),
);

// Xem danh sách nhân khẩu
router.get(
  "/",
  authorize("residents.view"),
  (req, res) => residentController.findAll(req, res),
);

// Tra cứu hộ hiện tại và lịch sử hộ của nhân khẩu
router.get(
  "/:id/households",
  authorize("residents.view"),
  (req: Request<{ id: string }>, res) => residentController.getHouseholdHistory(req, res),
);

// Xem chi tiết nhân khẩu
router.get(
  "/:id",
  authorize("residents.view"),
  (req: Request<{ id: string }>, res) =>
    residentController.findById(req, res),
);

// Thêm nhân khẩu
router.post(
  "/",
  authorize("residents.create"),
  (req, res) => residentController.create(req, res),
);

// Cập nhật nhân khẩu
router.patch(
  "/:id",
  authorize("residents.update"),
  (req: Request<{ id: string }>, res) =>
    residentController.update(req, res),
);

// Lưu trữ nhân khẩu
router.patch(
  "/:id/archive",
  authorize("residents.archive"),
  (req: Request<{ id: string }>, res) =>
    residentController.archive(req, res),
);

export default router;

// Khôi phục hồ sơ đã lưu trữ (dùng cùng quyền quản lý lưu trữ).
router.patch(
  "/:id/restore",
  authorize("residents.archive"),
  (req: Request<{ id: string }>, res) =>
    residentController.restore(req, res),
);
