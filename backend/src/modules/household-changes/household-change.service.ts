import { AppDataSource } from "../../config/database";
import { HouseholdChange } from "./household-change.entity";
import { ResidentChange } from "../resident-changes/resident-change.entity";

interface CombinedChangeRow {
  id: string;
  source: "household" | "resident";
  householdId: string | null;
  residentId: string | null;
  changeType: string;
  effectiveDate: string;
  previousValue: Record<string, unknown> | null;
  newValue: Record<string, unknown> | null;
  details: Record<string, unknown> | null;
  documentNumber: string | null;
  documentDate: string | null;
  notes: string | null;
  createdAt: Date | string;
  createdBy: string | null;
  createdByName: string | null;
  householdCode: string | null;
  householdAddress: string | null;
  residentCode: string | null;
  residentFullName: string | null;
  residentBirthDate: string | null;
  residentGender: string | null;
}

const combinedChangesSql = `
  WITH combined AS (
    SELECT
      hc.id::text AS id,
      'household'::text AS source,
      hc.household_id::text AS "householdId",
      hc.resident_id::text AS "residentId",
      hc.change_type AS "changeType",
      hc.effective_date::text AS "effectiveDate",
      hc.previous_value AS "previousValue",
      hc.new_value AS "newValue",
      hc.details AS details,
      hc.document_number AS "documentNumber",
      hc.document_date::text AS "documentDate",
      hc.notes AS notes,
      hc.created_at AS "createdAt",
      hc.created_by::text AS "createdBy",
      hu.full_name AS "createdByName",
      h.household_code AS "householdCode",
      h.address AS "householdAddress",
      r.resident_code AS "residentCode",
      r.full_name AS "residentFullName",
      r.birth_date::text AS "residentBirthDate",
      r.gender AS "residentGender"
    FROM household_changes hc
    LEFT JOIN households h ON h.id = hc.household_id
    LEFT JOIN residents r ON r.id = hc.resident_id
    LEFT JOIN users hu ON hu.id = hc.created_by

    UNION ALL

    SELECT
      ('resident:' || rc.id::text) AS id,
      'resident'::text AS source,
      NULL::text AS "householdId",
      rc.resident_id::text AS "residentId",
      rc.change_type AS "changeType",
      rc.effective_date::text AS "effectiveDate",
      rc.previous_value AS "previousValue",
      rc.new_value AS "newValue",
      rc.details AS details,
      rc.document_number AS "documentNumber",
      rc.document_date::text AS "documentDate",
      rc.notes AS notes,
      rc.created_at AS "createdAt",
      rc.created_by::text AS "createdBy",
      ru.full_name AS "createdByName",
      NULL::text AS "householdCode",
      NULL::text AS "householdAddress",
      r.resident_code AS "residentCode",
      r.full_name AS "residentFullName",
      r.birth_date::text AS "residentBirthDate",
      r.gender AS "residentGender"
    FROM resident_changes rc
    LEFT JOIN residents r ON r.id = rc.resident_id
    LEFT JOIN users ru ON ru.id = rc.created_by
    WHERE COALESCE(rc.details->>'householdChangeRecorded', 'false') <> 'true'
  )
`;

export class HouseholdChangeService {
  async getAll(params: {
    page?: number;
    limit?: number;
    search?: string;
    changeType?: string;
    dateFrom?: string;
    dateTo?: string;
    householdId?: string;
  }) {
    const page = Math.max(1, Number(params.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(params.limit) || 10));
    const values: any[] = [];
    const conditions: string[] = [];

    const addCondition = (sql: string, value: unknown) => {
      values.push(value);
      conditions.push(sql.replace("?", `$${values.length}`));
    };

    if (params.search?.trim()) {
      values.push(`%${params.search.trim()}%`);
      const keywordIndex = values.length;
      conditions.push(`(
        COALESCE("residentFullName", '') ILIKE $${keywordIndex}
        OR COALESCE("residentCode", '') ILIKE $${keywordIndex}
        OR COALESCE("householdCode", '') ILIKE $${keywordIndex}
        OR COALESCE("householdAddress", '') ILIKE $${keywordIndex}
        OR COALESCE("documentNumber", '') ILIKE $${keywordIndex}
      )`);
    }

    if (params.changeType) addCondition(`"changeType" = ?`, params.changeType);
    if (params.householdId) addCondition(`"householdId" = ?`, params.householdId);
    if (params.dateFrom) addCondition(`"effectiveDate" >= ?`, params.dateFrom);
    if (params.dateTo) addCondition(`"effectiveDate" <= ?`, params.dateTo);

    const whereSql = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
    const countRows = await AppDataSource.query(
      `${combinedChangesSql} SELECT COUNT(*)::int AS total FROM combined ${whereSql}`,
      values
    );
    const total = Number(countRows[0]?.total || 0);

    const dataValues = [...values, limit, (page - 1) * limit];
    const rows = await AppDataSource.query(
      `${combinedChangesSql}
       SELECT *
       FROM combined
       ${whereSql}
       ORDER BY "effectiveDate" DESC, "createdAt" DESC
       LIMIT $${dataValues.length - 1}
       OFFSET $${dataValues.length}`,
      dataValues
    ) as CombinedChangeRow[];

    const data = rows.map(row => ({
      id: row.id,
      source: row.source,
      householdId: row.householdId,
      residentId: row.residentId,
      changeType: row.changeType,
      effectiveDate: row.effectiveDate,
      previousValue: row.previousValue,
      newValue: row.newValue,
      details: row.details,
      documentNumber: row.documentNumber,
      documentDate: row.documentDate,
      notes: row.notes,
      createdAt: row.createdAt,
      createdBy: row.createdBy,
      createdByName: row.createdByName,
      household: row.householdId && row.householdCode
        ? {
            id: row.householdId,
            householdCode: row.householdCode,
            address: row.householdAddress || ""
          }
        : null,
      resident: row.residentId && row.residentFullName
        ? {
            id: row.residentId,
            residentCode: row.residentCode || "",
            fullName: row.residentFullName,
            birthDate: row.residentBirthDate || undefined,
            gender: row.residentGender || undefined
          }
        : null
    }));

    return {
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    };
  }

  async getById(id: string) {
    if (id.startsWith("resident:")) {
      const residentChange = await AppDataSource.getRepository(ResidentChange).findOne({
        where: { id: id.slice("resident:".length) },
        relations: { resident: true }
      });
      if (!residentChange) {
        throw Object.assign(new Error("Không tìm thấy biến động dân cư"), { status: 404 });
      }
      const actorRows = residentChange.createdBy
        ? await AppDataSource.query("SELECT full_name FROM users WHERE id = $1", [residentChange.createdBy])
        : [];
      return {
        ...residentChange,
        id: `resident:${residentChange.id}`,
        source: "resident" as const,
        householdId: null,
        household: null,
        createdByName: actorRows[0]?.full_name || null
      };
    }

    const change = await AppDataSource.getRepository(HouseholdChange).findOne({
      where: { id },
      relations: { household: true, resident: true }
    });
    if (!change) {
      throw Object.assign(new Error("Không tìm thấy biến động dân cư"), { status: 404 });
    }
    const actorRows = change.createdBy
      ? await AppDataSource.query("SELECT full_name FROM users WHERE id = $1", [change.createdBy])
      : [];
    return {
      ...change,
      source: "household" as const,
      createdByName: actorRows[0]?.full_name || null
    };
  }
}

export const householdChangeService = new HouseholdChangeService();
