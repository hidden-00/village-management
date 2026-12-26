import { AppDataSource } from "../../config/database";
import type {
  ReportRequest,
  ReportResult,
  ReportType,
  ReportFilters,
  ReportColumn
} from "./reports.types";

const residentColumns: ReportColumn[] = [
  { key: "rowNumber", label: "STT" },
  { key: "residentCode", label: "Mã nhân khẩu" },
  { key: "fullName", label: "Họ và tên" },
  { key: "birthDate", label: "Ngày sinh" },
  { key: "age", label: "Tuổi tại ngày thống kê" },
  { key: "gender", label: "Giới tính" },
  { key: "nationalId", label: "Số CCCD" },
  { key: "householdCode", label: "Mã hộ" },
  { key: "address", label: "Địa chỉ" },
  { key: "hamlet", label: "Thôn" },
  { key: "phone", label: "Điện thoại" }
];

const householdColumns: ReportColumn[] = [
  { key: "rowNumber", label: "STT" },
  { key: "householdCode", label: "Mã hộ" },
  { key: "headName", label: "Chủ hộ" },
  { key: "classificationLabel", label: "Phân loại hộ" },
  { key: "effectiveFrom", label: "Hiệu lực từ" },
  { key: "decisionNumber", label: "Số quyết định" },
  { key: "decisionDate", label: "Ngày quyết định" },
  { key: "memberCount", label: "Số nhân khẩu" },
  { key: "address", label: "Địa chỉ" },
  { key: "hamlet", label: "Thôn" }
];

const classificationLabels: Record<string, string> = {
  poor: "Hộ nghèo",
  near_poor: "Hộ cận nghèo",
  average: "Hộ trung bình",
  other: "Khác"
};

function isValidDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function dateOrToday(value?: string): string {
  if (value === undefined || value === "") return new Date().toISOString().slice(0, 10);
  if (!isValidDate(value)) throw new Error("Ngày thống kê không hợp lệ");
  return value;
}

function ageNumber(value: unknown, label: string): number {
  const age = Number(value);
  if (!Number.isInteger(age) || age < 0 || age > 120) {
    throw new Error(`${label} phải là số nguyên từ 0 đến 120`);
  }
  return age;
}

function addRowNumbers(rows: Record<string, unknown>[]) {
  return rows.map((row, index) => ({ rowNumber: index + 1, ...row }));
}

export class ReportsService {
  getCatalog() {
    return [
      {
        id: "elderly",
        group: "Nhân khẩu",
        title: "Danh sách người cao tuổi",
        description: "Lọc người đạt độ tuổi yêu cầu tại ngày xác định hoặc trong khoảng thời gian.",
        available: true
      },
      {
        id: "children",
        group: "Nhân khẩu",
        title: "Danh sách trẻ em",
        description: "Lọc trẻ em theo khoảng tuổi tại ngày xác định.",
        available: true
      },
      {
        id: "residents_by_age",
        group: "Nhân khẩu",
        title: "Danh sách nhân khẩu theo độ tuổi",
        description: "Lọc nhân khẩu theo tuổi, ngày thống kê và thôn.",
        available: true
      },
      {
        id: "household_classification",
        group: "Hộ gia đình",
        title: "Danh sách hộ theo phân loại",
        description: "Hộ nghèo, cận nghèo, trung bình theo quyết định có hiệu lực tại ngày thống kê.",
        available: true
      }
    ];
  }

  async generate(input: ReportRequest): Promise<ReportResult> {
    const filters = input.filters || {};
    switch (input.reportType) {
      case "elderly":
        return this.generateAgeReport("elderly", filters, 60, "Danh sách người cao tuổi");
      case "children":
        return this.generateAgeReport("children", filters, 0, "Danh sách trẻ em");
      case "residents_by_age":
        return this.generateAgeReport("residents_by_age", filters, 0, "Danh sách nhân khẩu theo độ tuổi");
      case "household_classification":
        return this.generateHouseholdClassification(filters);
      default:
        throw new Error("Mẫu báo cáo không được hỗ trợ");
    }
  }

  private async generateAgeReport(
    reportType: ReportType,
    filters: ReportFilters,
    defaultAge: number,
    title: string
  ): Promise<ReportResult> {
    const mode = filters.mode || (reportType === "elderly" ? "minimum" : "range");
    const asOfDate = dateOrToday(filters.asOfDate);
    const params: unknown[] = [asOfDate];
    const conditions = [
      "r.status = 'active'",
      "r.birth_date IS NOT NULL",
      "r.birth_date <= $1::date"
    ];

    if (mode === "range") {
      const minAge = ageNumber(filters.minAge ?? (reportType === "children" ? 0 : defaultAge), "Tuổi từ");
      const maxAge = ageNumber(filters.maxAge ?? (reportType === "children" ? 15 : 100), "Tuổi đến");
      if (minAge > maxAge) throw new Error("Tuổi từ không được lớn hơn tuổi đến");
      params.push(minAge, maxAge);
      conditions.push(`EXTRACT(YEAR FROM age($1::date, r.birth_date))::int BETWEEN $${params.length - 1} AND $${params.length}`);
    } else if (mode === "exact") {
      const age = ageNumber(filters.age ?? defaultAge, "Độ tuổi");
      params.push(age);
      conditions.push(`EXTRACT(YEAR FROM age($1::date, r.birth_date))::int = $${params.length}`);
    } else if (mode === "minimum") {
      const age = ageNumber(filters.age ?? (reportType === "elderly" ? 60 : defaultAge), "Độ tuổi");
      params.push(age);
      conditions.push(`EXTRACT(YEAR FROM age($1::date, r.birth_date))::int >= $${params.length}`);
    } else if (mode === "birthday_range") {
      const startDate = filters.startDate;
      const endDate = filters.endDate;
      if (!isValidDate(startDate) || !isValidDate(endDate) || startDate > endDate) {
        throw new Error("Khoảng ngày sinh nhật không hợp lệ");
      }
      const age = ageNumber(filters.age ?? defaultAge, "Độ tuổi");
      params.push(startDate, endDate, age);
      conditions.push(`(r.birth_date + make_interval(years => $${params.length}::int))::date BETWEEN $${params.length - 2}::date AND $${params.length - 1}::date`);
    } else {
      throw new Error("Kiểu lọc độ tuổi không hợp lệ");
    }

    if (filters.hamlet?.trim()) {
      params.push(filters.hamlet.trim());
      conditions.push(`h.hamlet = $${params.length}`);
    }

    const rows = await AppDataSource.query(
      `SELECT
        r.resident_code AS "residentCode",
        r.full_name AS "fullName",
        TO_CHAR(r.birth_date, 'YYYY-MM-DD') AS "birthDate",
        EXTRACT(YEAR FROM age($1::date, r.birth_date))::int AS age,
        r.gender AS gender,
        r.national_id AS "nationalId",
        hh.household_code AS "householdCode",
        COALESCE(hh.address, r.permanent_address) AS address,
        hh.hamlet AS hamlet,
        r.phone AS phone
      FROM residents r
      LEFT JOIN LATERAL (
        SELECT hm.household_id
        FROM household_members hm
        WHERE hm.resident_id = r.id AND hm.end_date IS NULL
        ORDER BY hm.start_date DESC
        LIMIT 1
      ) current_member ON TRUE
      LEFT JOIN households hh ON hh.id = current_member.household_id AND hh.status = 'active'
      WHERE ${conditions.join(" AND ")}
      ORDER BY r.birth_date ASC, r.full_name ASC
      LIMIT 10000`,
      params
    ) as Record<string, unknown>[];

    return {
      reportType,
      title,
      asOfDate: mode === "birthday_range" ? `${filters.startDate} – ${filters.endDate}` : asOfDate,
      columns: residentColumns,
      rows: addRowNumbers(rows),
      total: rows.length
    };
  }

  private async generateHouseholdClassification(filters: ReportFilters): Promise<ReportResult> {
    const asOfDate = dateOrToday(filters.asOfDate);
    const params: unknown[] = [asOfDate];
    const conditions = [
      "hc.effective_from <= $1::date",
      "(hc.effective_to IS NULL OR hc.effective_to >= $1::date)",
      "h.status = 'active'"
    ];

    if (filters.classification && filters.classification !== "all") {
      if (!Object.prototype.hasOwnProperty.call(classificationLabels, filters.classification)) {
        throw new Error("Loại phân loại hộ không hợp lệ");
      }
      params.push(filters.classification);
      conditions.push(`hc.classification = $${params.length}`);
    }
    if (filters.hamlet?.trim()) {
      params.push(filters.hamlet.trim());
      conditions.push(`h.hamlet = $${params.length}`);
    }

    const rows = await AppDataSource.query(
      `SELECT
        h.household_code AS "householdCode",
        head.full_name AS "headName",
        hc.classification AS classification,
        CASE hc.classification
          WHEN 'poor' THEN 'Hộ nghèo'
          WHEN 'near_poor' THEN 'Hộ cận nghèo'
          WHEN 'average' THEN 'Hộ trung bình'
          ELSE 'Khác'
        END AS "classificationLabel",
        TO_CHAR(hc.effective_from, 'YYYY-MM-DD') AS "effectiveFrom",
        hc.decision_number AS "decisionNumber",
        TO_CHAR(hc.decision_date, 'YYYY-MM-DD') AS "decisionDate",
        COUNT(hm.id)::int AS "memberCount",
        h.address AS address,
        h.hamlet AS hamlet
      FROM household_classifications hc
      JOIN households h ON h.id = hc.household_id
      LEFT JOIN household_members hm ON hm.household_id = h.id AND hm.end_date IS NULL
      LEFT JOIN residents head ON head.id = hm.resident_id AND hm.is_head = TRUE
      WHERE ${conditions.join(" AND ")}
      GROUP BY h.id, head.full_name, hc.id
      ORDER BY hc.classification, h.household_code
      LIMIT 10000`,
      params
    ) as Record<string, unknown>[];

    return {
      reportType: "household_classification",
      title: "Danh sách hộ theo phân loại",
      asOfDate,
      columns: householdColumns,
      rows: addRowNumbers(rows),
      total: rows.length
    };
  }

  async saveHouseholdClassification(input: {
    householdId: string;
    classification: string;
    effectiveFrom: string;
    decisionNumber?: string;
    decisionDate?: string;
    notes?: string;
  }, userId?: string) {
    const allowed = Object.keys(classificationLabels);
    if (!input.householdId) throw new Error("Vui lòng chọn hộ gia đình");
    if (!allowed.includes(input.classification)) throw new Error("Phân loại hộ không hợp lệ");
    if (!isValidDate(input.effectiveFrom)) throw new Error("Ngày bắt đầu hiệu lực không hợp lệ");
    if (input.decisionDate && !isValidDate(input.decisionDate)) throw new Error("Ngày quyết định không hợp lệ");

    const household = await AppDataSource.query(
      `SELECT id FROM households WHERE id = $1 AND status = 'active'`,
      [input.householdId]
    );
    if (!household.length) throw new Error("Không tìm thấy hộ gia đình đang hoạt động");

    return AppDataSource.transaction(async manager => {
      const overlappingHistory = await manager.query(
        `SELECT id FROM household_classifications
         WHERE household_id = $1
           AND effective_to IS NOT NULL
           AND effective_to >= $2::date
         FOR UPDATE`,
        [input.householdId, input.effectiveFrom]
      );
      if (overlappingHistory.length) {
        throw new Error("Ngày hiệu lực mới bị trùng với một giai đoạn phân loại đã lưu");
      }

      const current = await manager.query(
        `SELECT id, effective_from FROM household_classifications
         WHERE household_id = $1 AND effective_to IS NULL
         FOR UPDATE`,
        [input.householdId]
      ) as Array<{ id: string; effective_from: string }>;

      if (current[0]) {
        const currentStart = String(current[0].effective_from).slice(0, 10);
        if (input.effectiveFrom <= currentStart) {
          throw new Error("Ngày hiệu lực mới phải sau ngày bắt đầu của phân loại hiện tại");
        }
        await manager.query(
          `UPDATE household_classifications
           SET effective_to = ($2::date - INTERVAL '1 day')::date,
               updated_at = NOW()
           WHERE id = $1`,
          [current[0].id, input.effectiveFrom]
        );
      }

      const inserted = await manager.query(
        `INSERT INTO household_classifications
          (household_id, classification, effective_from, decision_number, decision_date, notes, created_by)
         VALUES ($1, $2, $3::date, $4, $5::date, $6, $7)
         RETURNING id, household_id AS "householdId", classification,
                   TO_CHAR(effective_from, 'YYYY-MM-DD') AS "effectiveFrom",
                   decision_number AS "decisionNumber",
                   TO_CHAR(decision_date, 'YYYY-MM-DD') AS "decisionDate"`,
        [input.householdId, input.classification, input.effectiveFrom,
          input.decisionNumber || null, input.decisionDate || null,
          input.notes || null, userId || null]
      );
      return inserted[0];
    });
  }
}
