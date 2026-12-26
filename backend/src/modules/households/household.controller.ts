
import { Request, Response, NextFunction } from "express";

type HouseholdParams = {
  id: string;
};

type HouseholdMemberParams = {
  id: string;
  memberId: string;
};

import { HouseholdService } from "./household.service";
import { exportHouseholdsExcel } from "../residents/resident-export";

const service = new HouseholdService();

function handleError(res: Response, error: unknown) {
  const err = error as Error & { statusCode?: number };

  return res.status(err.statusCode || 400).json({
    success: false,
    message: err.message || "Đã xảy ra lỗi"
  });
}

export class HouseholdController {
  async exportExcel(_req: Request, res: Response) {
    try {
      const buffer = await exportHouseholdsExcel();
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", "attachment; filename*=UTF-8\'\'danh-sach-ho-dan.xlsx");
      return res.send(buffer);
    } catch (error) {
      return handleError(res, error);
    }
  }

  async getAll(req: Request, res: Response) {
    try {
      const result = await service.getAll({
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 20,
        search: String(req.query.search || ""),
        status: String(req.query.status || ""),
        householdType: String(req.query.householdType || "")
      });

      return res.json({
        success: true,
        data: result.data,
        pagination: result.pagination
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async getById(req: Request<HouseholdParams>, res: Response) {
    try {
      const data = await service.getById(req.params.id);

      return res.json({
        success: true,
        data
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async create(req: Request, res: Response) {
    try {
      const data = await service.create(req.body, req.auth?.userId);

      return res.status(201).json({
        success: true,
        message: "Tạo hộ gia đình thành công",
        data
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async update(req: Request<HouseholdParams>, res: Response) {
    try {
      const data = await service.update(req.params.id, req.body, req.auth?.userId);

      return res.json({
        success: true,
        message: "Cập nhật hộ gia đình thành công",
        data
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async addMember(req: Request<HouseholdParams>, res: Response) {
    try {
      const data = await service.addMember(req.params.id, req.body, req.auth?.userId);

      return res.status(201).json({
        success: true,
        message: "Thêm thành viên thành công",
        data
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async splitHousehold(req: Request<HouseholdParams>, res: Response) {
    try {
      const data = await service.splitHousehold(req.params.id, req.body, req.auth?.userId);
      return res.status(201).json({
        success: true,
        message: "Tách hộ gia đình thành công.",
        data
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async mergeHousehold(req: Request<HouseholdParams>, res: Response) {
    try {
      const data = await service.mergeHousehold(req.params.id, req.body, req.auth?.userId);
      return res.json({
        success: true,
        message: "Nhập hộ gia đình thành công.",
        data
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async createBirth(req: Request<HouseholdParams>, res: Response) {
    try {
      const data = await service.createBirth(req.params.id, req.body, req.auth?.userId);
      return res.status(201).json({
        success: true,
        message: "Đã đăng ký khai sinh và thêm nhân khẩu vào hộ gia đình.",
        data
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async removeMember(req: Request<HouseholdMemberParams>, res: Response) {
    try {
      const data = await service.removeMember(
        req.params.id,
        req.params.memberId,
        {
          effectiveDate: req.body?.effectiveDate,
          changeType: req.body?.changeType,
          documentNumber: req.body?.documentNumber,
          documentDate: req.body?.documentDate,
          notes: req.body?.notes
        },
        req.auth?.userId
      );

      return res.json({
        success: true,
        message: "Đã kết thúc tư cách thành viên",
        data
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async changeHead(req: Request<HouseholdMemberParams>, res: Response) {
    try {
      const data = await service.changeHead(
        req.params.id,
        req.params.memberId,
        req.auth?.userId
      );

      return res.json({
        success: true,
        message: "Thay đổi chủ hộ thành công",
        data
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async archive(req: Request<HouseholdParams>, res: Response) {
    try {
      const data = await service.archive(req.params.id, req.auth?.userId);

      return res.json({
        success: true,
        message: "Lưu trữ hộ gia đình thành công",
        data
      });
    } catch (error) {
      return handleError(res, error);
    }
  }

  async updateMemberRelationship(req: Request, res: Response) {
    try {
      const householdId = String(req.params.householdId);
      const memberId = String(req.params.memberId);
      const { relationship } = req.body;

      const result = await service.updateMemberRelationship(
        householdId,
        memberId,
        relationship,
        req.auth?.userId
      );

      return res.json({
        success: true,
        data: result
      });
    } catch (error: any) {
      return res.status(error.statusCode || 400).json({
        success: false,
        message: error.message || "Không thể cập nhật quan hệ."
      });
    }
  }
}
