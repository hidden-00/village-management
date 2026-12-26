
import { AppDataSource } from "../../config/database";
import { Resident } from "./resident.entity";
import { EntityManager, IsNull } from "typeorm";
import { HouseholdMember } from "../household-members/household-member.entity";
import { recordHouseholdChange, recordResidentChange } from "../household-changes/change-recorder";

export interface ResidentQuery {
  page?: number;
  limit?: number;
  search?: string;
  gender?: string;
  status?: string;
  archived?: boolean;
}

export interface CreateResidentDto {
  fullName: string;
  birthDate?: string | undefined;
  gender?: string | undefined;
  nationalId?: string | undefined;
  nationalIdIssueDate?: string | undefined;
  nationalIdIssuePlace?: string | undefined;
  placeOfOrigin?: string | undefined;
  placeOfBirth?: string | undefined;
  permanentAddress?: string | undefined;
  temporaryAddress?: string | undefined;
  ethnicity?: string | undefined;
  nationality?: string | undefined;
  religion?: string | undefined;
  occupation?: string | undefined;
  workplace?: string | undefined;
  phone?: string | undefined;
  email?: string | undefined;
  maritalStatus?: string | undefined;
  status?: string;
  notes?: string | undefined;
}

const repository = () => AppDataSource.getRepository(Resident);

const searchableFields = [
  "resident.fullName",
  "resident.residentCode",
  "resident.nationalId",
  "resident.phone",
];

const editableFields = [
  "fullName",
  "birthDate",
  "gender",
  "nationalId",
  "nationalIdIssueDate",
  "nationalIdIssuePlace",
  "placeOfOrigin",
  "placeOfBirth",
  "permanentAddress",
  "temporaryAddress",
  "ethnicity",
  "nationality",
  "religion",
  "occupation",
  "workplace",
  "phone",
  "email",
  "maritalStatus",
  "status",
  "notes",
] as const;

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function todayDateOnly(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function normalizeName(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");
}

function validatePayload(data: {
  fullName?: unknown;
  nationalId?: unknown;
  email?: unknown;
  birthDate?: unknown;
}) {
  if (
    data.fullName !== undefined &&
    (typeof data.fullName !== "string" ||
      !data.fullName.trim() ||
      data.fullName.trim().length > 150)
  ) {
    throw new Error("Họ và tên không hợp lệ.");
  }

  if (
    data.nationalId !== undefined &&
    data.nationalId !== null &&
    data.nationalId !== "" &&
    !/^\d{12}$/.test(String(data.nationalId))
  ) {
    throw new Error("Số CCCD phải gồm đúng 12 chữ số.");
  }

  if (
    data.email !== undefined &&
    data.email !== null &&
    data.email !== "" &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(data.email))
  ) {
    throw new Error("Địa chỉ email không hợp lệ.");
  }

  for (const field of ["birthDate", "nationalIdIssueDate"]) {
    const value = (data as Record<string, unknown>)[field];

    if (value !== undefined && value !== null && value !== "") {
      if (
        typeof value !== "string" ||
        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        Number.isNaN(Date.parse(`${value}T00:00:00`))
      ) {
        throw new Error(`Trường ${field} phải có định dạng YYYY-MM-DD.`);
      }
    }
  }
}

export class ResidentService {
  async findAll(query: ResidentQuery) {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));

    const qb = repository().createQueryBuilder("resident");

    // Mặc định chỉ hiển thị hồ sơ chưa lưu trữ.
    // Khi chọn bộ lọc "Đã lưu trữ", chỉ lấy hồ sơ có archivedAt.
    if (query.archived === true) {
      qb.where("resident.archivedAt IS NOT NULL");
    } else {
      qb.where("resident.archivedAt IS NULL");
    }

    if (query.search?.trim()) {
      const keyword = `%${query.search.trim()}%`;

      qb.andWhere(
        `(${searchableFields
          .map((field) => `${field} ILIKE :keyword`)
          .join(" OR ")})`,
        { keyword },
      );
    }

    if (query.gender) {
      qb.andWhere("resident.gender = :gender", {
        gender: query.gender,
      });
    }

    if (query.status) {
      qb.andWhere("resident.status = :status", {
        status: query.status,
      });
    }

    qb.orderBy("resident.createdAt", "DESC")
      .skip((page - 1) * limit)
      .take(limit);

    const [items, total] = await qb.getManyAndCount();

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getStats() {
    const repo = repository();

    const [total, active, genderRows] = await Promise.all([
      repo.count({ where: { archivedAt: IsNull() } }),
      repo.count({
        where: {
          archivedAt: IsNull(),
          status: "active",
        },
      }),
      repo
        .createQueryBuilder("resident")
        .select("resident.gender", "gender")
        .addSelect("COUNT(*)", "count")
        .where("resident.archivedAt IS NULL")
        .groupBy("resident.gender")
        .getRawMany(),
    ]);

    return {
      total,
      active,
      gender: genderRows.map((row) => ({
        value: row.gender,
        count: Number(row.count),
      })),
    };
  }

  /** Tra cứu hộ hiện tại và toàn bộ lịch sử hộ của một nhân khẩu. */
  async getHouseholdHistory(residentId: string) {
    const resident = await repository().findOne({ where: { id: residentId } });
    if (!resident) throw new Error("Không tìm thấy hồ sơ nhân khẩu.");

    const memberships = await AppDataSource.getRepository(HouseholdMember)
      .createQueryBuilder("membership")
      .leftJoinAndSelect("membership.household", "household")
      .where("membership.residentId = :residentId", { residentId })
      .orderBy("membership.startDate", "DESC")
      .addOrderBy("membership.createdAt", "DESC")
      .getMany();

    const mapped = memberships.map((membership) => {
      const household = membership.household;
      const isCurrent = !membership.endDate &&
        !!household && !household.archivedAt && household.status === "active";
      return {
        membershipId: membership.id,
        householdId: membership.householdId,
        householdCode: household?.householdCode ?? "Không xác định",
        address: household?.address ?? "",
        hamlet: household?.hamlet ?? null,
        householdStatus: household?.status ?? "unknown",
        relationship: membership.relationship,
        isHead: membership.isHead,
        startDate: membership.startDate,
        endDate: membership.endDate ?? null,
        isCurrent,
      };
    });

    const currentMemberships = mapped.filter((item) => item.isCurrent);

    return {
      resident: {
        id: resident.id,
        residentCode: resident.residentCode,
        fullName: resident.fullName,
        archivedAt: resident.archivedAt ?? null,
        status: resident.status,
      },
      currentHousehold: currentMemberships.length === 1 ? currentMemberships[0] : null,
      currentHouseholds: currentMemberships,
      hasMultipleCurrentHouseholds: currentMemberships.length > 1,
      history: mapped,
    };
  }

  async findById(id: string) {
    // Cho phép mở chi tiết cả hồ sơ đã lưu trữ (chỉ đọc ở giao diện).
    const resident = await repository().findOne({
      where: { id },
    });

    if (!resident) {
      throw new Error("Không tìm thấy hồ sơ nhân khẩu.");
    }

    return resident;
  }

  async create(data: CreateResidentDto, actorUserId?: string) {
    validatePayload(data);

    if (!data.fullName?.trim()) {
      throw new Error("Vui lòng nhập họ và tên.");
    }

    const repo = repository();
    if (data.nationalId) {
      const duplicated = await repo.findOne({
        where: { nationalId: data.nationalId },
      });
      if (duplicated) {
        if (duplicated.archivedAt) {
          throw new Error(
            `CCCD này đã thuộc hồ sơ lưu trữ ${duplicated.residentCode} - ${duplicated.fullName}. Hãy khôi phục hồ sơ cũ, không tạo nhân khẩu mới.`,
          );
        }
        throw new Error(
          `CCCD này đã được sử dụng bởi hồ sơ ${duplicated.residentCode} - ${duplicated.fullName}.`,
        );
      }
    }

    const runner = AppDataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      await runner.query("SELECT pg_advisory_xact_lock(hashtext('residents_resident_code'))");
      const residentCode = await this.generateResidentCode(runner.manager);
      const resident = runner.manager.create(Resident, {
        residentCode,
        fullName: data.fullName.trim(),
        normalizedName: normalizeName(data.fullName),
        birthDate: data.birthDate || undefined,
        gender: data.gender || undefined,
        nationalId: data.nationalId || undefined,
        nationalIdIssueDate: data.nationalIdIssueDate || undefined,
        nationalIdIssuePlace: data.nationalIdIssuePlace || undefined,
        placeOfOrigin: data.placeOfOrigin || undefined,
        placeOfBirth: data.placeOfBirth || undefined,
        permanentAddress: data.permanentAddress || undefined,
        temporaryAddress: data.temporaryAddress || undefined,
        ethnicity: data.ethnicity || undefined,
        nationality: data.nationality || "Việt Nam",
        religion: data.religion || undefined,
        occupation: data.occupation || undefined,
        workplace: data.workplace || undefined,
        phone: data.phone || undefined,
        email: data.email || undefined,
        maritalStatus: data.maritalStatus || undefined,
        status: data.status || "active",
        notes: data.notes || undefined,
      });
      const saved = await runner.manager.save(Resident, resident);
      await recordResidentChange(runner.manager, {
      createdBy: actorUserId,
        residentId: saved.id,
        changeType: "profile_created",
        effectiveDate: todayDateOnly(),
        newValue: {
          residentCode: saved.residentCode,
          fullName: saved.fullName,
          birthDate: saved.birthDate,
          gender: saved.gender
        },
        details: { source: "resident_profile" },
        notes: "Tạo hồ sơ nhân khẩu"
      });
      await runner.commitTransaction();
      return saved;
    } catch (error) {
      await runner.rollbackTransaction();
      throw error;
    } finally {
      await runner.release();
    }
  }

  async update(id: string, data: Partial<CreateResidentDto>, actorUserId?: string) {
    validatePayload(data as Record<string, unknown>);

    const runner = AppDataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      const resident = await runner.manager.findOne(Resident, {
        where: { id, archivedAt: IsNull() },
        lock: { mode: "pessimistic_write" }
      });
      if (!resident) throw new Error("Không tìm thấy hồ sơ nhân khẩu.");

      if (data.status !== undefined && data.status !== resident.status) {
        throw new Error("Trạng thái cư trú phải được cập nhật thông qua nghiệp vụ chuyển đi hoặc khai tử.");
      }

      if (data.nationalId) {
        const duplicated = await runner.manager
          .createQueryBuilder(Resident, "resident")
          .where("resident.nationalId = :nationalId", { nationalId: data.nationalId })
          .andWhere("resident.id != :id", { id })
          .getOne();
        if (duplicated) throw new Error("Số CCCD đã tồn tại ở hồ sơ khác.");
      }

      const previousValue: Record<string, unknown> = {};
      const newValue: Record<string, unknown> = {};
      for (const field of editableFields) {
        if (data[field] === undefined) continue;
        const before = (resident as any)[field] ?? null;
        const after = (data as any)[field] === "" ? null : (data as any)[field];
        if (before !== after) {
          previousValue[field] = before;
          newValue[field] = after;
          (resident as any)[field] = after;
        }
      }
      if (data.fullName !== undefined) {
        resident.normalizedName = normalizeName(data.fullName);
      }

      const saved = await runner.manager.save(Resident, resident);
      if (Object.keys(newValue).length > 0) {
        const effectiveDate = todayDateOnly();
        const member = await runner.manager.findOne(HouseholdMember, {
          where: { residentId: id, endDate: IsNull() },
          relations: { household: true }
        });
        await recordResidentChange(runner.manager, {
      createdBy: actorUserId,
          residentId: id,
          changeType: "info_update",
          effectiveDate,
          previousValue,
          newValue,
          details: {
            source: "resident_profile",
            householdChangeRecorded: Boolean(member)
          },
          notes: "Cập nhật hồ sơ nhân khẩu"
        });
        if (member) {
          await recordHouseholdChange(runner.manager, {
      createdBy: actorUserId,
            householdId: member.householdId,
            residentId: id,
            changeType: "info_update",
            effectiveDate,
            previousValue,
            newValue,
            details: { source: "resident_profile" },
            notes: "Cập nhật thông tin nhân khẩu"
          });
        }
      }

      await runner.commitTransaction();
      return saved;
    } catch (error) {
      await runner.rollbackTransaction();
      throw error;
    } finally {
      await runner.release();
    }
  }

  async archive(id: string, actorUserId?: string, reason?: string) {
    const runner = AppDataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      const resident = await runner.manager.findOne(Resident, {
        where: { id, archivedAt: IsNull() },
        lock: { mode: "pessimistic_write" },
      });
      if (!resident) throw new Error("Không tìm thấy hồ sơ nhân khẩu hoặc hồ sơ đã được lưu trữ.");

      const activeMembership = await runner.manager.findOne(HouseholdMember, {
        where: { residentId: id, endDate: IsNull() },
      });
      if (activeMembership) {
        throw new Error("Nhân khẩu vẫn đang thuộc một hộ gia đình. Hãy kết thúc tư cách thành viên trước khi lưu trữ hồ sơ.");
      }

      const archivedAt = new Date();
      resident.archivedAt = archivedAt;
      const saved = await runner.manager.save(Resident, resident);
      await recordResidentChange(runner.manager, {
        createdBy: actorUserId,
        residentId: id,
        changeType: "profile_archived",
        effectiveDate: todayDateOnly(),
        previousValue: { archivedAt: null },
        newValue: { archivedAt: archivedAt.toISOString() },
        details: { source: "resident_profile", reason: reason?.trim() || null },
        notes: reason?.trim() || "Lưu trữ hồ sơ nhân khẩu",
      });
      await runner.commitTransaction();
      return saved;
    } catch (error) {
      await runner.rollbackTransaction();
      throw error;
    } finally {
      await runner.release();
    }
  }

  async restore(id: string, actorUserId?: string, reason?: string) {
    const runner = AppDataSource.createQueryRunner();
    await runner.connect();
    await runner.startTransaction();
    try {
      const resident = await runner.manager.findOne(Resident, {
        where: { id },
        lock: { mode: "pessimistic_write" },
      });
      if (!resident) throw new Error("Không tìm thấy hồ sơ nhân khẩu.");
      if (!resident.archivedAt) throw new Error("Hồ sơ này hiện không ở trạng thái lưu trữ.");

      // CCCD của hồ sơ lưu trữ vẫn được giữ độc quyền. Kiểm tra lại để
      // phát hiện dữ liệu cũ bị trùng trước khi mở hồ sơ.
      if (resident.nationalId) {
        const duplicate = await runner.manager
          .createQueryBuilder(Resident, "resident")
          .where("resident.nationalId = :nationalId", { nationalId: resident.nationalId })
          .andWhere("resident.id <> :id", { id })
          .getOne();
        if (duplicate) {
          throw new Error(
            `Không thể khôi phục vì CCCD đang được gắn với hồ sơ ${duplicate.residentCode} - ${duplicate.fullName}. Cần đối chiếu dữ liệu trước.`,
          );
        }
      }

      const activeMembership = await runner.manager.findOne(HouseholdMember, {
        where: { residentId: id, endDate: IsNull() },
      });
      if (activeMembership) {
        throw new Error("Hồ sơ đang có tư cách thành viên hộ gia đình còn hiệu lực. Cần kiểm tra dữ liệu hộ trước khi khôi phục.");
      }

      const previousArchivedAt = resident.archivedAt;
      resident.archivedAt = null;
      const saved = await runner.manager.save(Resident, resident);
      await recordResidentChange(runner.manager, {
        createdBy: actorUserId,
        residentId: id,
        changeType: "profile_restored",
        effectiveDate: todayDateOnly(),
        previousValue: { archivedAt: previousArchivedAt.toISOString() },
        newValue: { archivedAt: null },
        details: { source: "resident_profile", reason: reason?.trim() || null },
        notes: reason?.trim() || "Khôi phục hồ sơ nhân khẩu",
      });
      await runner.commitTransaction();
      return saved;
    } catch (error) {
      await runner.rollbackTransaction();
      throw error;
    } finally {
      await runner.release();
    }
  }

  private async generateResidentCode(manager: EntityManager = AppDataSource.manager): Promise<string> {
    const result = await manager.getRepository(Resident)
      .createQueryBuilder("resident")
      .select("MAX(CAST(SUBSTRING(resident.residentCode FROM 3) AS INTEGER))", "max")
      .where("resident.residentCode LIKE 'ND%'")
      .getRawOne();

    const nextNumber = Number(result?.max || 0) + 1;

    return `ND${String(nextNumber).padStart(4, "0")}`;
  }
}

export const residentService = new ResidentService();
