
import { Request, Response } from "express";
import { householdChangeService } from "./household-change.service";

function getErrorStatus(error: unknown): number {
    if (
        typeof error === "object" &&
        error !== null &&
        "status" in error &&
        typeof error.status === "number"
    ) {
        return error.status;
    }
    if (
        typeof error === "object" &&
        error !== null &&
        "statusCode" in error &&
        typeof error.statusCode === "number"
    ) {
        return error.statusCode;
    }

    return 500;
}

function getErrorMessage(error: unknown): string {
    return error instanceof Error
        ? error.message
        : "Đã xảy ra lỗi khi xử lý biến động dân cư";
}

export class HouseholdChangeController {
    async getAll(req: Request, res: Response) {
        try {
            const result = await householdChangeService.getAll({
                page: Number(req.query.page) || 1,
                limit: Number(req.query.limit) || 10,
                search: req.query.search as string,
                changeType: req.query.changeType as string,
                dateFrom: req.query.dateFrom as string,
                dateTo: req.query.dateTo as string,
                householdId: req.query.householdId as string
            });

            return res.status(200).json({
                success: true,
                ...result
            });
        } catch (error) {
            return res.status(getErrorStatus(error)).json({
                success: false,
                message: getErrorMessage(error)
            });
        }
    }

    async getById(req: Request, res: Response) {
        try {
            const id = req.params.id;

            if (typeof id !== "string") {
                return res.status(400).json({
                    success: false,
                    message: "Mã biến động không hợp lệ"
                });
            }

            const change = await householdChangeService.getById(id);

            return res.status(200).json({
                success: true,
                data: change
            });
        } catch (error) {
            return res.status(getErrorStatus(error)).json({
                success: false,
                message: getErrorMessage(error)
            });
        }
    }

}

export const householdChangeController = new HouseholdChangeController();
