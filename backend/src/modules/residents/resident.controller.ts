
import { Request, Response } from "express";
import { residentService } from "./resident.service";
import { exportResidentsExcel } from "./resident-export";

function getResidentId(req: Request): string {
  const id = req.params.id;

  if (typeof id !== "string" || !id.trim()) {
    throw new Error("ID nhân khẩu không hợp lệ");
  }

  return id;
}

export class ResidentController {
  async exportExcel(_req: Request, res: Response) {
    try {
      const buffer = await exportResidentsExcel();
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      res.setHeader("Content-Disposition", "attachment; filename*=UTF-8\'\'danh-sach-dan-cu.xlsx");
      return res.send(buffer);
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  async findAll(req: Request, res: Response) {
    try {
      const result = await residentService.findAll({
        page: Number(req.query.page),
        limit: Number(req.query.limit),
        search: String(req.query.search || ""),
        gender: req.query.gender ? String(req.query.gender) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        archived: String(req.query.archived || "false") === "true",
      });

      return res.json({
        success: true,
        data: result,
      });
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  async getStats(_req: Request, res: Response) {
    try {
      const data = await residentService.getStats();

      return res.json({
        success: true,
        data,
      });
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  async getHouseholdHistory(req: Request, res: Response) {
    try {
      const data = await residentService.getHouseholdHistory(getResidentId(req));
      return res.json({ success: true, data });
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  async findById(req: Request, res: Response) {
    try {
      const data = await residentService.findById(getResidentId(req));

      return res.json({
        success: true,
        data,
      });
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  async create(req: Request, res: Response) {
    try {
      const data = await residentService.create(req.body, req.auth?.userId);

      return res.status(201).json({
        success: true,
        message: "Thêm nhân khẩu thành công.",
        data,
      });
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  async update(req: Request, res: Response) {
    try {
      const data = await residentService.update(
        getResidentId(req),
        req.body,
        req.auth?.userId
      );

      return res.json({
        success: true,
        message: "Cập nhật hồ sơ thành công.",
        data,
      });
    } catch (error) {
      return this.handleError(res, error);
    }
  }

  async archive(req: Request, res: Response) {
    try {
      const data = await residentService.archive(
        getResidentId(req),
        req.auth?.userId,
        typeof req.body?.reason === "string" ? req.body.reason : undefined,
      );

      return res.json({
        success: true,
        message: "Đã lưu trữ hồ sơ nhân khẩu.",
        data,
      });
    } catch (error) {
      return this.handleError(res, error);
    }
  }


   async restore(req: Request, res: Response) {
    try {
      const data = await residentService.restore(
        getResidentId(req),
        req.auth?.userId,
        typeof req.body?.reason === "string" ? req.body.reason : undefined,
      );

      return res.json({
        success: true,
        message: "Đã khôi phục hồ sơ nhân khẩu. Hồ sơ vẫn giữ nguyên mã nhân khẩu và CCCD.",
        data,
      });
    } catch (error) {
      return this.handleError(res, error);
    }
  }
  
  private handleError(res: Response, error: unknown) {
    const message =
      error instanceof Error ? error.message : "Đã xảy ra lỗi.";

    const status = message.includes("Không tìm thấy") ? 404 : 400;

    return res.status(status).json({
      success: false,
      message,
    });
  }
}

export const residentController = new ResidentController();
