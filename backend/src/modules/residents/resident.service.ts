
import { AppDataSource } from "../../config/database";
import { Resident } from "./resident.entity";
import { IsNull } from "typeorm";

export interface ResidentQuery {
  page?: number;
  limit?: number;
  search?: string;
  gender?: string;
  status?: string;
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

    const qb = repository()
      .createQueryBuilder("resident")
      .where("resident.archivedAt IS NULL");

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

  async findById(id: string) {
    const resident = await repository().findOne({
      where: { id, archivedAt: IsNull() },
    });

    if (!resident) {
      throw new Error("Không tìm thấy hồ sơ nhân khẩu.");
    }

    return resident;
  }

  async create(data: CreateResidentDto) {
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
        throw new Error("Số CCCD đã tồn tại.");
      }
    }

    const residentCode = await this.generateResidentCode();

    const resident = repo.create({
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

    return repo.save(resident);
  }

  async update(id: string, data: Partial<CreateResidentDto>) {
    validatePayload(data as Record<string, unknown>);

    const repo = repository();
    const resident = await this.findById(id);

    if (data.nationalId) {
      const duplicated = await repo
        .createQueryBuilder("resident")
        .where("resident.nationalId = :nationalId", {
          nationalId: data.nationalId,
        })
        .andWhere("resident.id != :id", { id })
        .getOne();

      if (duplicated) {
        throw new Error("Số CCCD đã tồn tại ở hồ sơ khác.");
      }
    }

    for (const field of editableFields) {
      if (data[field] !== undefined) {
        (resident as any)[field] = data[field];
      }
    }

    if (data.fullName !== undefined) {
      resident.normalizedName = normalizeName(data.fullName);
    }

    return repo.save(resident);
  }

  async archive(id: string) {
    const repo = repository();
    const resident = await this.findById(id);

    // Chỉ đánh dấu lưu trữ, không xóa hồ sơ và không tự ý
    // thay đổi status khi chưa xác nhận CHECK constraint.
    resident.archivedAt = new Date();

    return repo.save(resident);
  }

  private async generateResidentCode(): Promise<string> {
    const repo = repository();

    const result = await repo
      .createQueryBuilder("resident")
      .select("MAX(CAST(SUBSTRING(resident.residentCode FROM 3) AS INTEGER))", "max")
      .where("resident.residentCode LIKE 'ND%'")
      .getRawOne();

    const nextNumber = Number(result?.max || 0) + 1;

    return `ND${String(nextNumber).padStart(4, "0")}`;
  }
}

export const residentService = new ResidentService();
