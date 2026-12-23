
import { Router } from "express";
import { HouseholdController } from "./household.controller";

const router = Router();
const controller = new HouseholdController();


router.get("/", (req, res) => controller.getAll(req, res));
router.get("/:id", (req, res) => controller.getById(req, res));

router.post("/", (req, res) => controller.create(req, res));
router.patch("/:id", (req, res) => controller.update(req, res));

router.post("/:id/members", (req, res) =>
  controller.addMember(req, res)
);

router.patch("/:id/members/:memberId/end", (req, res) =>
  controller.removeMember(req, res)
);

router.patch("/:id/members/:memberId/head", (req, res) =>
  controller.changeHead(req, res)
);

router.patch("/:id/archive", (req, res) =>
  controller.archive(req, res)
);

router.patch(
  "/:householdId/members/:memberId/relationship",
  controller.updateMemberRelationship.bind(controller)
);

export default router;
