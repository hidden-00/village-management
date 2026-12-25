
import { AppDataSource } from "../../config/database";

interface GenderStat {
  value: string | null;
  count: number;
}

export interface DashboardStats {
  totalResidents: number;
  totalHouseholds: number;
  newResidentsThisMonth: number;
  residentChangesThisMonth: number;
  gender: GenderStat[];
}

export class DashboardService {
  async getStats(): Promise<DashboardStats> {
    // Thống kê tổng quan
    const [summary] = await AppDataSource.query(`
      SELECT
        (
          SELECT COUNT(*)
          FROM residents
          WHERE archived_at IS NULL
            AND status = 'active'
        ) AS "totalResidents",

        (
          SELECT COUNT(*)
          FROM households
          WHERE archived_at IS NULL
            AND status = 'active'
        ) AS "totalHouseholds",

        (
          SELECT COUNT(*)
          FROM residents
          WHERE archived_at IS NULL
            AND created_at >= DATE_TRUNC('month', CURRENT_DATE)
            AND created_at < DATE_TRUNC('month', CURRENT_DATE)
                                + INTERVAL '1 month'
        ) AS "newResidentsThisMonth",

        (
          SELECT COUNT(*)
          FROM household_changes
          WHERE created_at >= DATE_TRUNC('month', CURRENT_DATE)
            AND created_at < DATE_TRUNC('month', CURRENT_DATE)
                                + INTERVAL '1 month'
        )
        +
        (
          SELECT COUNT(*)
          FROM resident_changes
          WHERE created_at >= DATE_TRUNC('month', CURRENT_DATE)
            AND created_at < DATE_TRUNC('month', CURRENT_DATE)
                                + INTERVAL '1 month'
            AND COALESCE(details->>'householdChangeRecorded', 'false') <> 'true'
        ) AS "residentChangesThisMonth"
    `);

    // Thống kê giới tính
    const genderRows: Array<{
      value: string | null;
      count: string;
    }> = await AppDataSource.query(`
      SELECT
        gender AS value,
        COUNT(*) AS count
      FROM residents
      WHERE archived_at IS NULL
        AND status = 'active'
      GROUP BY gender
      ORDER BY gender ASC
    `);

    return {
      totalResidents: Number(summary.totalResidents) || 0,
      totalHouseholds: Number(summary.totalHouseholds) || 0,
      newResidentsThisMonth:
        Number(summary.newResidentsThisMonth) || 0,
      residentChangesThisMonth:
        Number(summary.residentChangesThisMonth) || 0,
      gender: genderRows.map((item) => ({
        value: item.value,
        count: Number(item.count) || 0,
      })),
    };
  }
}
