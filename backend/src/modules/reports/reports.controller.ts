import type { Request, Response, NextFunction } from "express";
import { ReportsService } from "./reports.service";
import type { ReportRequest } from "./reports.types";

const service = new ReportsService();

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+@\-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}

export class ReportsController {
  catalog(_req: Request, res: Response) {
    return res.json({ success: true, data: service.getCatalog() });
  }

  async preview(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.generate(req.body as ReportRequest);
      return res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  async exportCsv(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await service.generate(req.body as ReportRequest);
      const header = result.columns.map(column => csvCell(column.label)).join(",");
      const body = result.rows.map(row =>
        result.columns.map(column => csvCell(row[column.key])).join(",")
      );
      const csv = [header, ...body].join("\r\n");
      const filename = `bao-cao-${result.reportType}-${new Date().toISOString().slice(0, 10)}.csv`;
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
      return res.send(`\uFEFF${csv}`);
    } catch (error) {
      next(error);
    }
  }

  async saveClassification(req: Request, res: Response, next: NextFunction) {
    try {
      const data = await service.saveHouseholdClassification(req.body, req.auth?.userId);
      return res.status(201).json({ success: true, message: "Đã lưu phân loại hộ", data });
    } catch (error) {
      next(error);
    }
  }
}
