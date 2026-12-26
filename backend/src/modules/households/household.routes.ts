
import { Request, Router } from "express";
import { HouseholdController } from "./household.controller";
import { authorize } from "../../middlewares/authorize";

const router = Router();
const controller = new HouseholdController();

// Xuất danh sách hộ dân ra Excel theo nhóm hộ và thành viên
router.get("/export/excel", authorize("households.view"), (req, res) =>
  controller.exportExcel(req, res)
);

// Xem danh sách hộ gia đình
router.get(
  "/",
  authorize("households.view"),
  (req, res) => controller.getAll(req, res)
);

// Xem chi tiết hộ gia đình
router.get(
  "/:id",
  authorize("households.view"),
  (req: Request<{ id: string }>, res) => controller.getById(req, res)
);

// Tạo hộ gia đình
router.post(
  "/",
  authorize("households.create"),
  (req, res) => controller.create(req, res)
);

// Cập nhật thông tin hộ gia đình
router.patch(
  "/:id",
  authorize("households.update"),
  (req: Request<{ id: string }>, res) => controller.update(req, res)
);

// Tách hộ gia đình.
router.post(
  "/:id/split",
  authorize("households.update"),
  (req: Request<{ id: string }>, res) => controller.splitHousehold(req, res)
);

// Nhập toàn bộ thành viên của hộ nguồn vào hộ nhận.
router.post(
  "/:id/merge",
  authorize("households.update"),
  (req: Request<{ id: string }>, res) => controller.mergeHousehold(req, res)
);

// Đăng ký khai sinh và tự động tạo hồ sơ nhân khẩu trong hộ.
router.post(
  "/:id/birth",
  authorize("residents.create", "households.update"),
  (req: Request<{ id: string }>, res) => controller.createBirth(req, res)
);

// Thêm thành viên có hồ sơ sẵn.
router.post(
  "/:id/members",
  authorize("households.update"),
  (req: Request<{ id: string }>, res) => controller.addMember(req, res)
);

// Kết thúc tư cách thành viên
router.patch(
  "/:id/members/:memberId/end",
  authorize("households.update"),
  (req: Request<{ id: string; memberId: string }>, res) => controller.removeMember(req, res)
);

// Thay đổi chủ hộ
router.patch(
  "/:id/members/:memberId/head",
  authorize("households.update"),
  (req: Request<{ id: string; memberId: string }>, res) => controller.changeHead(req, res)
);

// Lưu trữ hộ gia đình
router.patch(
  "/:id/archive",
  authorize("households.update"),
  (req: Request<{ id: string }>, res) => controller.archive(req, res)
);

// Cập nhật quan hệ với chủ hộ
router.patch(
  "/:householdId/members/:memberId/relationship",
  authorize("households.update"),
  controller.updateMemberRelationship.bind(controller)
);

export default router;
