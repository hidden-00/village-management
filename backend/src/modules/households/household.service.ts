
import { randomUUID } from "crypto";
import { AppDataSource } from "../../config/database";
import { Household } from "./household.entity";
import { HouseholdMember } from "../household-members/household-member.entity";
import { Resident } from "../residents/resident.entity";
import { IsNull } from "typeorm";
import { recordHouseholdChange, recordResidentChange } from "../household-changes/change-recorder";

function isValidDateOnly(value?: string): boolean {
    if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function todayDateOnly(): string {
    const now = new Date();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    return `${now.getFullYear()}-${month}-${day}`;
}

export class HouseholdService {
    private householdRepo = AppDataSource.getRepository(Household);

    // Danh sách hộ gia đình
    async getAll(query: {
        page?: number;
        limit?: number;
        search?: string;
        status?: string;
        householdType?: string;
    }) {
        const page = Math.max(1, Number(query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(query.limit) || 10));
        const skip = (page - 1) * limit;

        const queryBuilder = this.householdRepo
            .createQueryBuilder("household")
            .leftJoin(
                "household.members",
                "member",
                "member.endDate IS NULL"
            )
            .leftJoin(
                "member.resident",
                "resident",
                "resident.archivedAt IS NULL"
            )
            .select("household.id", "id")
            .addSelect("household.householdCode", "householdCode")
            .addSelect("household.address", "address")
            .addSelect("household.hamlet", "hamlet")
            .addSelect("household.householdType", "householdType")
            .addSelect("household.status", "status")
            .addSelect("household.notes", "notes")
            .addSelect("COUNT(resident.id)", "memberCount")
            .where("household.archivedAt IS NULL")
            .groupBy("household.id")
            .orderBy("household.householdCode", "ASC");

        if (query.search?.trim()) {
            queryBuilder.andWhere(
                `(
        household.householdCode ILIKE :search
        OR household.address ILIKE :search
        OR household.hamlet ILIKE :search
      )`,
                { search: `%${query.search.trim()}%` }
            );
        }

        // Lọc theo trạng thái hộ
        if (query.status) {
            queryBuilder.andWhere(
                "household.status = :status",
                { status: query.status }
            );
        }

        // Lọc theo loại hộ
        if (query.householdType) {
            queryBuilder.andWhere(
                "household.householdType = :householdType",
                { householdType: query.householdType }
            );
        }

        const countQuery = this.householdRepo
            .createQueryBuilder("household")
            .where("household.archivedAt IS NULL");

        if (query.search?.trim()) {
            countQuery.andWhere(
                `(
            household.householdCode ILIKE :search
            OR household.address ILIKE :search
            OR household.hamlet ILIKE :search
        )`,
                { search: `%${query.search.trim()}%` }
            );
        }

        if (query.status) {
            countQuery.andWhere(
                "household.status = :status",
                { status: query.status }
            );
        }

        if (query.householdType) {
            countQuery.andWhere(
                "household.householdType = :householdType",
                { householdType: query.householdType }
            );
        }

        const [data, total] = await Promise.all([
            queryBuilder
                .offset(skip)
                .limit(limit)
                .getRawMany(),

            countQuery.getCount()
        ]);

        return {
            data: data.map(item => ({
                ...item,
                memberCount: Number(item.memberCount) || 0
            })),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        };
    }
    // Chi tiết hộ gia đình và thành viên hiện tại
    async getById(id: string) {
        const household = await this.householdRepo
            .createQueryBuilder("household")
            .leftJoinAndSelect(
                "household.members",
                "member",
                "member.endDate IS NULL"
            )
            .leftJoinAndSelect("member.resident", "resident")
            .where("household.id = :id", { id })
            .andWhere("household.archivedAt IS NULL")
            .orderBy("member.isHead", "DESC")
            .addOrderBy("resident.residentCode", "ASC")
            .getOne();

        if (!household) {
            throw Object.assign(new Error("Không tìm thấy hộ gia đình"), {
                statusCode: 404
            });
        }

        return household;
    }

    // Tạo hộ gia đình và ghi nhận lịch sử trong cùng transaction.
    // Tạo hộ gia đình và ghi nhận lịch sử trong cùng transaction.
    async create(data: {
        householdCode: string;
        address: string;
        hamlet?: string;
        householdType?: string;
        notes?: string;
    }, actorUserId?: string) {
        const householdCode = data.householdCode?.trim();
        const address = data.address?.trim();

        if (!householdCode) {
            throw new Error("Mã hộ gia đình không được để trống");
        }

        if (householdCode.length > 30) {
            throw new Error("Mã hộ gia đình không được vượt quá 30 ký tự");
        }

        if (!address) {
            throw new Error("Địa chỉ hộ gia đình không được để trống");
        }

        const runner = AppDataSource.createQueryRunner();
        await runner.connect();
        await runner.startTransaction();

        try {
            // Kiểm tra mã hộ đã tồn tại chưa.
            const existingHousehold = await runner.manager.findOne(Household, {
                where: { householdCode }
            });

            if (existingHousehold) {
                throw Object.assign(
                    new Error("Mã hộ gia đình đã tồn tại. Vui lòng sử dụng mã khác."),
                    { statusCode: 409 }
                );
            }

            const household = runner.manager.create(Household, {
                householdCode,
                address,
                hamlet: data.hamlet?.trim() || undefined,
                householdType: data.householdType || undefined,
                notes: data.notes?.trim() || undefined,
                status: "active"
            });

            const saved = await runner.manager.save(Household, household);

            await recordHouseholdChange(runner.manager, {
                createdBy: actorUserId,
                householdId: saved.id,
                changeType: "household_created",
                effectiveDate: todayDateOnly(),
                newValue: {
                    householdCode: saved.householdCode,
                    address: saved.address,
                    hamlet: saved.hamlet,
                    householdType: saved.householdType
                },
                details: { source: "household_management" },
                notes: "Tạo hộ gia đình mới"
            });

            await runner.commitTransaction();
            return saved;

        } catch (error: any) {
            await runner.rollbackTransaction();

            // Phòng trường hợp hai yêu cầu tạo cùng mã hộ xảy ra đồng thời.
            if (error?.code === "23505") {
                throw Object.assign(
                    new Error("Mã hộ gia đình đã tồn tại. Vui lòng sử dụng mã khác."),
                    { statusCode: 409 }
                );
            }

            throw error;
        } finally {
            await runner.release();
        }
    }

    // Cập nhật thông tin hộ và lưu giá trị trước/sau trong cùng transaction.
    // Cập nhật thông tin hộ và lưu giá trị trước/sau trong cùng transaction.
    async update(
        id: string,
        data: {
            householdCode?: string;
            address?: string;
            hamlet?: string;
            householdType?: string;
            notes?: string;
            status?: string;
        },
        actorUserId?: string
    ) {
        const runner = AppDataSource.createQueryRunner();
        await runner.connect();
        await runner.startTransaction();

        try {
            const household = await runner.manager.findOne(Household, {
                where: { id, archivedAt: IsNull() },
                lock: { mode: "pessimistic_write" }
            });

            if (!household) {
                throw Object.assign(
                    new Error("Không tìm thấy hộ gia đình"),
                    { statusCode: 404 }
                );
            }

            const previousValue: Record<string, unknown> = {};
            const newValue: Record<string, unknown> = {};

            const fields = [
                "householdCode",
                "address",
                "hamlet",
                "householdType",
                "notes",
                "status"
            ] as const;

            for (const field of fields) {
                if (data[field] === undefined) continue;

                const next = typeof data[field] === "string"
                    ? data[field]!.trim()
                    : data[field];

                if (field === "householdCode") {
                    if (!next) {
                        throw new Error("Mã hộ gia đình không được để trống");
                    }

                    if (String(next).length > 30) {
                        throw new Error("Mã hộ gia đình không được vượt quá 30 ký tự");
                    }
                }

                if (field === "address" && !next) {
                    throw new Error("Địa chỉ hộ gia đình không được để trống");
                }

                if (
                    field === "status" &&
                    !["active", "separated"].includes(String(next))
                ) {
                    throw new Error("Trạng thái hộ gia đình không hợp lệ");
                }

                // Chỉ kiểm tra trùng khi mã hộ thực sự thay đổi.
                if (
                    field === "householdCode" &&
                    next !== household.householdCode
                ) {
                    const existingHousehold = await runner.manager
                        .createQueryBuilder(Household, "household")
                        .where("household.householdCode = :householdCode", {
                            householdCode: next
                        })
                        .andWhere("household.id != :id", { id })
                        .getOne();

                    if (existingHousehold) {
                        throw Object.assign(
                            new Error("Mã hộ gia đình đã được sử dụng bởi hộ khác."),
                            { statusCode: 409 }
                        );
                    }
                }

                const current = household[field];

                if (current !== next) {
                    previousValue[field] = current ?? null;
                    newValue[field] = next || null;

                    (household as any)[field] = next || undefined;
                }
            }

            const saved = await runner.manager.save(Household, household);

            // Chỉ ghi lịch sử khi thực sự có thay đổi.
            if (Object.keys(newValue).length > 0) {
                await recordHouseholdChange(runner.manager, {
                    createdBy: actorUserId,
                    householdId: id,
                    changeType: "info_update",
                    effectiveDate: todayDateOnly(),
                    previousValue,
                    newValue,
                    details: { source: "household_management" },
                    notes: "Cập nhật thông tin hộ gia đình"
                });
            }

            await runner.commitTransaction();
            return saved;

        } catch (error: any) {
            await runner.rollbackTransaction();

            if (error?.code === "23505") {
                throw Object.assign(
                    new Error("Mã hộ gia đình đã tồn tại. Vui lòng sử dụng mã khác."),
                    { statusCode: 409 }
                );
            }

            throw error;
        } finally {
            await runner.release();
        }
    }

    // Thêm nhân khẩu vào hộ
    async addMember(
        householdId: string,
        data: {
            residentId: string;
            relationship: string;
            startDate?: string;
            isHead?: boolean;
            notes?: string;
        },
        actorUserId?: string
    ) {
        if (!data.residentId || !data.relationship?.trim()) {
            throw new Error("Thiếu thông tin nhân khẩu hoặc quan hệ với chủ hộ");
        }

        const runner = AppDataSource.createQueryRunner();
        await runner.connect();
        await runner.startTransaction();

        try {
            const household = await runner.manager.findOne(Household, {
                where: { id: householdId },
                lock: { mode: "pessimistic_write" }
            });

            if (!household || household.archivedAt) {
                throw Object.assign(new Error("Không tìm thấy hộ gia đình"), {
                    statusCode: 404
                });
            }

            if (household.status !== "active") {
                throw new Error("Không thể thêm thành viên vào hộ không hoạt động");
            }

            const resident = await runner.manager.findOne(Resident, {
                where: { id: data.residentId },
                lock: { mode: "pessimistic_write" }
            });

            if (!resident || resident.archivedAt || resident.status === "deceased" || resident.status === "archived") {
                throw new Error("Nhân khẩu không tồn tại hoặc không còn đủ điều kiện tiếp nhận");
            }

            const existing = await runner.manager
                .createQueryBuilder(HouseholdMember, "member")
                .where("member.residentId = :residentId", {
                    residentId: data.residentId
                })
                .andWhere("member.endDate IS NULL")
                .getOne();

            if (existing) {
                throw new Error("Nhân khẩu đang thuộc một hộ gia đình khác");
            }

            if (data.relationship.trim() === "Chủ hộ" && data.isHead !== true) {
                throw new Error("Nếu quan hệ là Chủ hộ, vui lòng đánh dấu thành viên này là chủ hộ.");
            }

            const currentHead = await runner.manager.findOne(HouseholdMember, {
                where: { householdId, endDate: IsNull(), isHead: true }
            });
            if (!currentHead && data.isHead !== true) {
                throw new Error("Hộ gia đình chưa có chủ hộ. Thành viên đầu tiên phải được xác định là chủ hộ.");
            }

            let previousHead: HouseholdMember | null = null;
            if (data.isHead) {
                previousHead = currentHead;
                if (previousHead) {
                    const previousHeadRelationship = previousHead.relationship;
                    previousHead.isHead = false;
                    if (previousHead.relationship === "Chủ hộ") previousHead.relationship = "Khác";
                    await runner.manager.save(HouseholdMember, previousHead);
                    await recordResidentChange(runner.manager, {
                        createdBy: actorUserId,
                        residentId: previousHead.residentId,
                        changeType: "head_change",
                        effectiveDate: data.startDate || todayDateOnly(),
                        previousValue: { isHead: true, relationship: previousHeadRelationship },
                        newValue: { isHead: false, relationship: previousHead.relationship },
                        details: { source: "household_management", householdId, householdChangeRecorded: true },
                        notes: "Không còn là chủ hộ"
                    });
                }
            }

            const startDate = data.startDate || todayDateOnly();
            if (!isValidDateOnly(startDate) || startDate > todayDateOnly()) {
                throw new Error("Ngày bắt đầu tư cách thành viên không hợp lệ hoặc không được ở tương lai.");
            }
            const member = runner.manager.create(HouseholdMember, {
                householdId,
                residentId: data.residentId,
                relationship: data.isHead === true ? "Chủ hộ" : data.relationship.trim(),
                startDate,
                isHead: data.isHead === true,
                notes: data.notes?.trim() || undefined
            });

            const saved = await runner.manager.save(HouseholdMember, member);
            const effectiveDate = member.startDate;
            const previousResidentStatus = resident.status;
            if (resident.status === "moved_out") {
                resident.status = "active";
                await runner.manager.save(Resident, resident);
            }

            await recordHouseholdChange(runner.manager, {
                createdBy: actorUserId,
                householdId,
                residentId: resident.id,
                changeType: "move_in",
                effectiveDate,
                previousValue: { status: previousResidentStatus },
                newValue: {
                    householdCode: household.householdCode,
                    relationship: member.relationship,
                    isHead: member.isHead,
                    residentStatus: resident.status
                },
                details: { source: "household_management", action: "add_member" },
                notes: "Tiếp nhận nhân khẩu vào hộ gia đình"
            });
            await recordResidentChange(runner.manager, {
                createdBy: actorUserId,
                residentId: resident.id,
                changeType: "move_in",
                effectiveDate,
                previousValue: { householdId: null },
                newValue: {
                    householdId,
                    householdCode: household.householdCode,
                    status: resident.status
                },
                details: { source: "household_management", action: "add_member", householdChangeRecorded: true }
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

    // Khai sinh: tạo hồ sơ nhân khẩu, thêm vào hộ và ghi lịch sử trong một transaction.
    async createBirth(
        householdId: string,
        data: {
            fullName: string;
            birthDate: string;
            gender?: string;
            relationship?: string;
            effectiveDate?: string;
            documentNumber?: string;
            documentDate?: string;
            notes?: string;
        },
        actorUserId?: string
    ) {
        if (!data.fullName?.trim()) throw new Error("Vui lòng nhập họ và tên trẻ.");
        if (!isValidDateOnly(data.birthDate)) {
            throw new Error("Ngày sinh không hợp lệ.");
        }
        if (data.gender && !["male", "female", "other"].includes(data.gender)) {
            throw new Error("Giới tính không hợp lệ.");
        }

        const runner = AppDataSource.createQueryRunner();
        await runner.connect();
        await runner.startTransaction();
        try {
            const household = await runner.manager.findOne(Household, {
                where: { id: householdId, archivedAt: IsNull() },
                lock: { mode: "pessimistic_write" }
            });
            if (!household || household.status !== "active") {
                throw Object.assign(new Error("Hộ gia đình không tồn tại hoặc không hoạt động."), { statusCode: 404 });
            }
            const householdHead = await runner.manager.findOne(HouseholdMember, {
                where: { householdId, endDate: IsNull(), isHead: true }
            });
            if (!householdHead) {
                throw new Error("Hộ gia đình chưa có chủ hộ. Vui lòng xác định chủ hộ trước khi đăng ký khai sinh.");
            }

            await runner.query("SELECT pg_advisory_xact_lock(hashtext('residents_resident_code'))");
            const maxCode = await runner.manager
                .createQueryBuilder(Resident, "resident")
                .select("MAX(CAST(SUBSTRING(resident.residentCode FROM 3) AS INTEGER))", "max")
                .where("resident.residentCode LIKE 'ND%'")
                .getRawOne();
            const residentCode = `ND${String(Number(maxCode?.max || 0) + 1).padStart(4, "0")}`;
            const resident = runner.manager.create(Resident, {
                residentCode,
                fullName: data.fullName.trim(),
                normalizedName: data.fullName.trim().replace(/\\s+/g, " ").toLocaleLowerCase("vi"),
                birthDate: data.birthDate,
                gender: data.gender || undefined,
                nationality: "Việt Nam",
                status: "active"
            });
            const savedResident = await runner.manager.save(Resident, resident);

            const effectiveDate = data.effectiveDate || data.birthDate;
            const today = todayDateOnly();
            if (data.birthDate > today) throw new Error("Ngày sinh không được ở tương lai.");
            if (!isValidDateOnly(effectiveDate) || effectiveDate < data.birthDate || effectiveDate > today) {
                throw new Error("Ngày phát sinh khai sinh không hợp lệ.");
            }
            if (data.documentDate && (
                !isValidDateOnly(data.documentDate) ||
                data.documentDate < data.birthDate ||
                data.documentDate > today
            )) {
                throw new Error("Ngày cấp giấy khai sinh không hợp lệ.");
            }
            const member = runner.manager.create(HouseholdMember, {
                householdId,
                residentId: savedResident.id,
                relationship: data.relationship?.trim() || "Con",
                isHead: false,
                startDate: effectiveDate
            });
            const savedMember = await runner.manager.save(HouseholdMember, member);

            const eventData = {
                effectiveDate,
                previousValue: { householdId: null },
                newValue: {
                    residentCode,
                    fullName: savedResident.fullName,
                    birthDate: savedResident.birthDate,
                    gender: savedResident.gender,
                    householdCode: household.householdCode
                },
                documentNumber: data.documentNumber,
                documentDate: data.documentDate,
                notes: data.notes,
                details: { source: "household_management", action: "birth_registration" }
            };
            await recordHouseholdChange(runner.manager, {
                createdBy: actorUserId,
                householdId,
                residentId: savedResident.id,
                changeType: "birth",
                ...eventData
            });
            await recordResidentChange(runner.manager, {
                createdBy: actorUserId,
                residentId: savedResident.id,
                changeType: "birth",
                ...eventData,
                details: { ...eventData.details, householdChangeRecorded: true }
            });

            await runner.commitTransaction();
            return { resident: savedResident, member: savedMember };
        } catch (error) {
            await runner.rollbackTransaction();
            throw error;
        } finally {
            await runner.release();
        }
    }

    // Kết thúc tư cách thành viên trong hộ
    // Kết thúc tư cách thành viên trong hộ
    async removeMember(
        householdId: string,
        memberId: string,
        options: {
            effectiveDate?: string;
            changeType?: "move_out" | "death";
            documentNumber?: string;
            documentDate?: string;
            notes?: string;
        } = {},
        actorUserId?: string
    ) {
        const runner = AppDataSource.createQueryRunner();

        await runner.connect();
        await runner.startTransaction();

        try {
            // Khóa hộ để tránh hai thao tác thay đổi thành viên
            // xảy ra đồng thời trên cùng một hộ.
            const household = await runner.manager.findOne(Household, {
                where: { id: householdId },
                lock: { mode: "pessimistic_write" }
            });

            if (!household || household.archivedAt) {
                throw Object.assign(
                    new Error("Không tìm thấy hộ gia đình"),
                    { statusCode: 404 }
                );
            }

            const member = await runner.manager.findOne(HouseholdMember, {
                where: {
                    id: memberId,
                    householdId,
                    endDate: IsNull()
                },
                lock: { mode: "pessimistic_write" }
            });

            if (!member) {
                throw Object.assign(
                    new Error("Không tìm thấy thành viên đang thuộc hộ"),
                    { statusCode: 404 }
                );
            }

            // Bắt buộc chuyển quyền chủ hộ trước khi kết thúc thành viên.
            if (member.isHead) {
                throw Object.assign(
                    new Error(
                        "Không thể kết thúc tư cách thành viên của chủ hộ. Vui lòng chuyển quyền chủ hộ cho thành viên khác trước."
                    ),
                    { statusCode: 400 }
                );
            }

            const effectiveDate = options.effectiveDate || todayDateOnly();
            if (!isValidDateOnly(effectiveDate) || effectiveDate > todayDateOnly()) {
                throw new Error("Ngày kết thúc tư cách thành viên không hợp lệ hoặc không được ở tương lai");
            }
            const changeType = options.changeType || "move_out";
            if (options.documentDate && (
                !isValidDateOnly(options.documentDate) ||
                options.documentDate > todayDateOnly()
            )) {
                throw new Error("Ngày cấp giấy tờ không hợp lệ");
            }
            if (!["move_out", "death"].includes(changeType)) {
                throw new Error("Loại biến động kết thúc thành viên không hợp lệ");
            }

            const resident = await runner.manager.findOne(Resident, {
                where: { id: member.residentId },
                lock: { mode: "pessimistic_write" }
            });
            if (!resident) throw new Error("Không tìm thấy hồ sơ nhân khẩu");

            const previousValue = {
                householdCode: household.householdCode,
                relationship: member.relationship,
                residentStatus: resident.status,
                endDate: member.endDate ?? null
            };
            member.endDate = effectiveDate;
            const saved = await runner.manager.save(HouseholdMember, member);

            if (changeType === "death") resident.status = "deceased";
            else resident.status = "moved_out";
            await runner.manager.save(Resident, resident);

            await recordHouseholdChange(runner.manager, {
                createdBy: actorUserId,
                householdId,
                residentId: resident.id,
                changeType,
                effectiveDate,
                previousValue,
                newValue: {
                    endDate: effectiveDate,
                    residentStatus: resident.status
                },
                documentNumber: options.documentNumber,
                documentDate: options.documentDate,
                notes: options.notes,
                details: { source: "household_management", action: "end_membership", householdChangeRecorded: true }
            });
            await recordResidentChange(runner.manager, {
                createdBy: actorUserId,
                residentId: resident.id,
                changeType,
                effectiveDate,
                previousValue,
                newValue: { householdId: null, endDate: effectiveDate, status: resident.status },
                documentNumber: options.documentNumber,
                documentDate: options.documentDate,
                notes: options.notes,
                details: { source: "household_management", action: "end_membership", householdChangeRecorded: true }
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

    // Chuyển chủ hộ
    // Chuyển chủ hộ
    async changeHead(householdId: string, memberId: string, actorUserId?: string) {
        const runner = AppDataSource.createQueryRunner();

        await runner.connect();
        await runner.startTransaction();

        try {
            const household = await runner.manager.findOne(Household, {
                where: { id: householdId },
                lock: { mode: "pessimistic_write" }
            });

            if (!household || household.archivedAt) {
                throw Object.assign(
                    new Error("Không tìm thấy hộ gia đình"),
                    { statusCode: 404 }
                );
            }

            const member = await runner.manager.findOne(HouseholdMember, {
                where: {
                    id: memberId,
                    householdId,
                    endDate: IsNull()
                },
                lock: { mode: "pessimistic_write" }
            });

            if (!member) {
                throw Object.assign(
                    new Error("Thành viên được chọn không còn thuộc hộ gia đình"),
                    { statusCode: 404 }
                );
            }

            if (member.isHead) {
                await runner.commitTransaction();
                return member;
            }

            const previousHead = await runner.manager.findOne(HouseholdMember, {
                where: { householdId, endDate: IsNull(), isHead: true }
            });
            const previousHeadResident = previousHead
                ? await runner.manager.findOne(Resident, { where: { id: previousHead.residentId } })
                : null;
            const previousHeadRelationship = previousHead?.relationship ?? null;

            // Bỏ quyền chủ hộ của tất cả thành viên hiện tại.
            await runner.manager
                .createQueryBuilder()
                .update(HouseholdMember)
                .set({ isHead: false })
                .where("household_id = :householdId", { householdId })
                .andWhere("end_date IS NULL")
                .execute();

            if (previousHead && previousHead.id !== member.id) {
                previousHead.isHead = false;
                if (previousHead.relationship === "Chủ hộ") previousHead.relationship = "Khác";
                await runner.manager.save(HouseholdMember, previousHead);
            }

            // Chuyển quyền và cập nhật quan hệ cho chủ hộ mới.
            member.isHead = true;
            member.relationship = "Chủ hộ";

            const saved = await runner.manager.save(HouseholdMember, member);
            const resident = await runner.manager.findOne(Resident, {
                where: { id: member.residentId }
            });
            await recordHouseholdChange(runner.manager, {
                createdBy: actorUserId,
                householdId,
                residentId: member.residentId,
                changeType: "head_change",
                effectiveDate: todayDateOnly(),
                previousValue: {
                    headName: previousHeadResident?.fullName ?? "Chưa xác định"
                },
                newValue: {
                    headName: resident?.fullName ?? "Chưa xác định"
                },
                details: { source: "household_management", action: "change_head" },
                notes: "Thay đổi chủ hộ"
            });
            if (previousHead && previousHeadResident) {
                await recordResidentChange(runner.manager, {
                    createdBy: actorUserId,
                    residentId: previousHeadResident.id,
                    changeType: "head_change",
                    effectiveDate: todayDateOnly(),
                    previousValue: { isHead: true, relationship: previousHeadRelationship },
                    newValue: { isHead: false, relationship: previousHead.relationship },
                    details: { source: "household_management", householdId, householdChangeRecorded: true },
                    notes: "Không còn là chủ hộ"
                });
            }
            if (resident) {
                await recordResidentChange(runner.manager, {
                    createdBy: actorUserId,
                    residentId: resident.id,
                    changeType: "head_change",
                    effectiveDate: todayDateOnly(),
                    previousValue: { isHead: false },
                    newValue: { isHead: true, relationship: "Chủ hộ" },
                    details: { source: "household_management", householdId, householdChangeRecorded: true }
                });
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

    // Tách hộ: tạo hộ mới và chuyển các thành viên được chọn trong cùng transaction.
    async splitHousehold(
        householdId: string,
        data: {
            address: string;
            hamlet?: string;
            householdType?: string;
            memberIds: string[];
            newHeadMemberId: string;
            replacementHeadMemberId?: string;
            effectiveDate: string;
            notes?: string;
        },
        actorUserId?: string
    ) {
        const memberIds = [...new Set(data.memberIds || [])];
        if (!data.address?.trim()) throw new Error("Vui lòng nhập địa chỉ hộ mới.");
        if (memberIds.length === 0) throw new Error("Vui lòng chọn thành viên chuyển sang hộ mới.");
        if (!data.newHeadMemberId || !memberIds.includes(data.newHeadMemberId)) {
            throw new Error("Vui lòng chọn chủ hộ mới trong danh sách thành viên được chuyển.");
        }
        if (!isValidDateOnly(data.effectiveDate)) throw new Error("Ngày tách hộ không hợp lệ.");

        const runner = AppDataSource.createQueryRunner();
        await runner.connect();
        await runner.startTransaction();
        try {
            const source = await runner.manager.findOne(Household, {
                where: { id: householdId, archivedAt: IsNull() },
                lock: { mode: "pessimistic_write" }
            });
            if (!source) throw Object.assign(new Error("Không tìm thấy hộ gia đình nguồn."), { statusCode: 404 });
            if (source.status !== "active") throw new Error("Chỉ được tách hộ đang hoạt động.");

            const activeMembers = await runner.manager.find(HouseholdMember, {
                where: { householdId, endDate: IsNull() },
                relations: { resident: true }
            });
            const selectedMembers = activeMembers.filter(member => memberIds.includes(member.id));
            if (selectedMembers.length !== memberIds.length) {
                throw new Error("Danh sách thành viên tách hộ không hợp lệ hoặc đã thay đổi. Vui lòng tải lại dữ liệu.");
            }
            const remainingMembers = activeMembers.filter(member => !memberIds.includes(member.id));
            const currentHead = activeMembers.find(member => member.isHead);
            const newHead = selectedMembers.find(member => member.id === data.newHeadMemberId);
            if (!newHead) throw new Error("Không tìm thấy chủ hộ mới trong nhóm tách hộ.");

            let replacementHead: HouseholdMember | undefined;
            if (remainingMembers.length > 0 && (!currentHead || memberIds.includes(currentHead.id))) {
                replacementHead = remainingMembers.find(member => member.id === data.replacementHeadMemberId);
                if (!replacementHead) {
                    throw new Error("Hộ cũ vẫn còn thành viên. Vui lòng chọn chủ hộ mới cho hộ cũ.");
                }
            }

            const newHousehold = runner.manager.create(Household, {
                householdCode: `HK-${randomUUID().slice(0, 8).toUpperCase()}`,
                address: data.address.trim(),
                hamlet: data.hamlet?.trim() || source.hamlet || undefined,
                householdType: data.householdType || source.householdType || undefined,
                status: "active",
                notes: data.notes?.trim() || undefined
            });
            const savedNewHousehold = await runner.manager.save(Household, newHousehold);

            const movedResidents: Array<{ id: string; residentCode: string; fullName: string }> = [];
            for (const member of selectedMembers) {
                const resident = await runner.manager.findOne(Resident, {
                    where: { id: member.residentId },
                    lock: { mode: "pessimistic_write" }
                });
                if (!resident || resident.archivedAt || resident.status !== "active") {
                    throw new Error("Một nhân khẩu trong danh sách tách hộ không còn hợp lệ hoặc không ở trạng thái đang cư trú.");
                }
                member.endDate = data.effectiveDate;
                await runner.manager.save(HouseholdMember, member);

                const nextMember = runner.manager.create(HouseholdMember, {
                    householdId: savedNewHousehold.id,
                    residentId: member.residentId,
                    relationship: member.id === data.newHeadMemberId
                        ? "Chủ hộ"
                        : member.relationship === "Chủ hộ" ? "Khác" : member.relationship,
                    isHead: member.id === data.newHeadMemberId,
                    startDate: data.effectiveDate,
                    notes: member.notes
                        ? `${member.notes} | Quan hệ cần rà soát sau khi tách hộ`
                        : "Quan hệ với chủ hộ mới cần rà soát sau khi tách hộ"
                });
                await runner.manager.save(HouseholdMember, nextMember);

                movedResidents.push({
                    id: member.residentId,
                    residentCode: resident.residentCode,
                    fullName: resident.fullName
                });
                await recordResidentChange(runner.manager, {
                    createdBy: actorUserId,
                    residentId: member.residentId,
                    changeType: "household_split",
                    effectiveDate: data.effectiveDate,
                    previousValue: {
                        householdCode: source.householdCode,
                        isHead: member.isHead,
                        relationship: member.relationship
                    },
                    newValue: {
                        householdCode: savedNewHousehold.householdCode,
                        isHead: member.id === data.newHeadMemberId,
                        relationship: member.id === data.newHeadMemberId
                            ? "Chủ hộ"
                            : member.relationship === "Chủ hộ" ? "Khác" : member.relationship
                    },
                    details: { source: "household_management", householdChangeRecorded: true },
                    notes: data.notes
                });
            }

            if (replacementHead) {
                replacementHead.isHead = true;
                replacementHead.relationship = "Chủ hộ";
                await runner.manager.save(HouseholdMember, replacementHead);
                await recordResidentChange(runner.manager, {
                    createdBy: actorUserId,
                    residentId: replacementHead.residentId,
                    changeType: "head_change",
                    effectiveDate: data.effectiveDate,
                    previousValue: { isHead: false },
                    newValue: { isHead: true, relationship: "Chủ hộ" },
                    details: { source: "household_management", householdChangeRecorded: true },
                    notes: "Thay đổi chủ hộ sau khi tách hộ"
                });
            }
            if (remainingMembers.length === 0) {
                source.status = "separated";
                await runner.manager.save(Household, source);
            }

            await recordHouseholdChange(runner.manager, {
                createdBy: actorUserId,
                householdId,
                changeType: "household_split",
                effectiveDate: data.effectiveDate,
                previousValue: {
                    householdCode: source.householdCode,
                    memberCount: activeMembers.length
                },
                newValue: {
                    newHouseholdCode: savedNewHousehold.householdCode,
                    newHouseholdAddress: savedNewHousehold.address,
                    movedMembers: movedResidents,
                    remainingMemberCount: remainingMembers.length
                },
                details: { source: "household_management", newHouseholdId: savedNewHousehold.id },
                notes: data.notes || "Tách hộ gia đình"
            });

            await runner.commitTransaction();
            return {
                household: savedNewHousehold,
                movedMembers: movedResidents,
                remainingMemberCount: remainingMembers.length
            };
        } catch (error) {
            await runner.rollbackTransaction();
            throw error;
        } finally {
            await runner.release();
        }
    }

    // Nhập toàn bộ thành viên của một hộ nguồn vào hộ nhận.
    async mergeHousehold(
        targetHouseholdId: string,
        data: {
            sourceHouseholdId: string;
            effectiveDate: string;
            notes?: string;
        },
        actorUserId?: string
    ) {
        if (!data.sourceHouseholdId || data.sourceHouseholdId === targetHouseholdId) {
            throw new Error("Vui lòng chọn một hộ nguồn khác hộ nhận.");
        }
        if (!isValidDateOnly(data.effectiveDate) || data.effectiveDate > todayDateOnly()) {
            throw new Error("Ngày nhập hộ không hợp lệ hoặc không được ở tương lai.");
        }

        const runner = AppDataSource.createQueryRunner();
        await runner.connect();
        await runner.startTransaction();
        try {
            const ids = [targetHouseholdId, data.sourceHouseholdId].sort();
            await runner.query(
                "SELECT id FROM households WHERE id = ANY($1::uuid[]) ORDER BY id FOR UPDATE",
                [ids]
            );
            const target = await runner.manager.findOne(Household, {
                where: { id: targetHouseholdId, archivedAt: IsNull() }
            });
            const source = await runner.manager.findOne(Household, {
                where: { id: data.sourceHouseholdId, archivedAt: IsNull() }
            });
            if (!target || !source) throw Object.assign(new Error("Không tìm thấy hộ nhận hoặc hộ nguồn."), { statusCode: 404 });
            if (target.status !== "active" || source.status !== "active") {
                throw new Error("Chỉ được nhập các hộ đang hoạt động.");
            }

            const targetMembers = await runner.manager.find(HouseholdMember, {
                where: { householdId: targetHouseholdId, endDate: IsNull() },
                relations: { resident: true }
            });
            const sourceMembers = await runner.manager.find(HouseholdMember, {
                where: { householdId: data.sourceHouseholdId, endDate: IsNull() },
                relations: { resident: true }
            });
            if (sourceMembers.length === 0) throw new Error("Hộ nguồn không còn thành viên để nhập.");
            const targetHead = targetMembers.find(member => member.isHead);
            const sourceHead = sourceMembers.find(member => member.isHead);
            if (!targetHead && !sourceHead) {
                throw new Error("Không xác định được chủ hộ mới. Vui lòng thiết lập chủ hộ trước khi nhập hộ.");
            }

            let promotedSourceHead = false;
            const movedResidents: Array<{ id: string; residentCode: string; fullName: string }> = [];
            for (const member of sourceMembers) {
                const resident = await runner.manager.findOne(Resident, {
                    where: { id: member.residentId },
                    lock: { mode: "pessimistic_write" }
                });
                if (!resident || resident.archivedAt || resident.status !== "active") {
                    throw new Error("Một nhân khẩu trong hộ nguồn không còn hợp lệ hoặc không ở trạng thái đang cư trú.");
                }
                member.endDate = data.effectiveDate;
                await runner.manager.save(HouseholdMember, member);

                const shouldBeHead = !targetHead && !promotedSourceHead && member.isHead;
                const nextRelationship = shouldBeHead
                    ? "Chủ hộ"
                    : member.isHead ? "Khác" : member.relationship;
                const nextMember = runner.manager.create(HouseholdMember, {
                    householdId: targetHouseholdId,
                    residentId: member.residentId,
                    relationship: nextRelationship,
                    isHead: shouldBeHead,
                    startDate: data.effectiveDate,
                    notes: member.notes
                        ? `${member.notes} | Quan hệ cần rà soát sau khi nhập hộ`
                        : "Quan hệ với chủ hộ cần rà soát sau khi nhập hộ"
                });
                await runner.manager.save(HouseholdMember, nextMember);
                if (shouldBeHead) promotedSourceHead = true;

                movedResidents.push({
                    id: member.residentId,
                    residentCode: resident.residentCode,
                    fullName: resident.fullName
                });
                await recordResidentChange(runner.manager, {
                    createdBy: actorUserId,
                    residentId: member.residentId,
                    changeType: "household_merge",
                    effectiveDate: data.effectiveDate,
                    previousValue: {
                        householdCode: source.householdCode,
                        isHead: member.isHead,
                        relationship: member.relationship
                    },
                    newValue: {
                        householdCode: target.householdCode,
                        isHead: shouldBeHead,
                        relationship: nextRelationship
                    },
                    details: { source: "household_management", householdChangeRecorded: true },
                    notes: data.notes
                });
            }

            source.status = "archived";
            source.archivedAt = new Date();
            await runner.manager.save(Household, source);

            await recordHouseholdChange(runner.manager, {
                createdBy: actorUserId,
                householdId: targetHouseholdId,
                changeType: "household_merge",
                effectiveDate: data.effectiveDate,
                previousValue: {
                    sourceHouseholdCode: source.householdCode,
                    sourceAddress: source.address,
                    sourceMemberCount: sourceMembers.length
                },
                newValue: {
                    targetHouseholdCode: target.householdCode,
                    targetAddress: target.address,
                    totalMemberCount: targetMembers.length + sourceMembers.length
                },
                details: {
                    source: "household_management",
                    sourceHouseholdId: source.id,
                    sourceHouseholdArchived: true,
                    relationshipReviewRequired: true
                },
                notes: data.notes || "Nhập hộ gia đình. Cần rà soát lại quan hệ của các thành viên hộ nguồn với chủ hộ mới."
            });

            await runner.commitTransaction();
            return {
                household: target,
                archivedHouseholdId: source.id,
                movedMembers: movedResidents
            };
        } catch (error) {
            await runner.rollbackTransaction();
            throw error;
        } finally {
            await runner.release();
        }
    }

    // Lưu trữ hộ gia đình sau khi không còn thành viên đang hoạt động.
    async archive(id: string, actorUserId?: string) {
        const runner = AppDataSource.createQueryRunner();
        await runner.connect();
        await runner.startTransaction();
        try {
            const household = await runner.manager.findOne(Household, {
                where: { id, archivedAt: IsNull() },
                lock: { mode: "pessimistic_write" }
            });
            if (!household) {
                throw Object.assign(new Error("Không tìm thấy hộ gia đình"), { statusCode: 404 });
            }

            const activeMembers = await runner.manager.getRepository(HouseholdMember).count({
                where: { householdId: id, endDate: IsNull() }
            });
            if (activeMembers > 0) {
                throw new Error("Hộ vẫn còn thành viên. Hãy chuyển hoặc kết thúc tư cách thành viên trước khi lưu trữ.");
            }

            const previousValue = { status: household.status, archivedAt: null };
            household.status = "archived";
            household.archivedAt = new Date();
            const saved = await runner.manager.save(Household, household);

            await recordHouseholdChange(runner.manager, {
                createdBy: actorUserId,
                householdId: id,
                changeType: "household_archived",
                effectiveDate: todayDateOnly(),
                previousValue,
                newValue: { status: household.status, archivedAt: household.archivedAt.toISOString() },
                details: { source: "household_management" },
                notes: "Lưu trữ hộ gia đình"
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

    // Cập nhật quan hệ của thành viên với chủ hộ
    async updateMemberRelationship(
        householdId: string,
        memberId: string,
        relationship: string,
        actorUserId?: string
    ) {
        if (!relationship?.trim()) {
            throw new Error("Quan hệ không được để trống");
        }

        const runner = AppDataSource.createQueryRunner();

        await runner.connect();
        await runner.startTransaction();

        try {
            const household = await runner.manager.findOne(Household, {
                where: { id: householdId },
                lock: { mode: "pessimistic_write" }
            });

            if (!household || household.archivedAt) {
                throw Object.assign(
                    new Error("Không tìm thấy hộ gia đình"),
                    { statusCode: 404 }
                );
            }

            const member = await runner.manager.findOne(HouseholdMember, {
                where: {
                    id: memberId,
                    householdId,
                    endDate: IsNull()
                },
                lock: { mode: "pessimistic_write" }
            });

            if (!member) {
                throw Object.assign(
                    new Error("Không tìm thấy thành viên đang thuộc hộ"),
                    { statusCode: 404 }
                );
            }

            // Không cho sửa quan hệ theo cách làm lệch trạng thái chủ hộ.
            if (member.isHead && relationship.trim() !== "Chủ hộ") {
                throw new Error("Đây là chủ hộ. Hãy sử dụng chức năng Chuyển chủ hộ trước khi thay đổi quan hệ.");
            }
            if (!member.isHead && relationship.trim() === "Chủ hộ") {
                throw new Error("Muốn đặt thành viên làm chủ hộ, hãy sử dụng chức năng Chuyển chủ hộ.");
            }

            const previousRelationship = member.relationship;
            const nextRelationship = relationship.trim();
            if (previousRelationship === nextRelationship) {
                await runner.commitTransaction();
                return member;
            }
            member.relationship = nextRelationship;

            const saved = await runner.manager.save(HouseholdMember, member);
            const effectiveDate = todayDateOnly();
            await recordHouseholdChange(runner.manager, {
                createdBy: actorUserId,
                householdId,
                residentId: member.residentId,
                changeType: "info_update",
                effectiveDate,
                previousValue: { relationship: previousRelationship },
                newValue: { relationship: member.relationship },
                details: { source: "household_management", action: "update_relationship" },
                notes: "Cập nhật quan hệ với chủ hộ"
            });
            await recordResidentChange(runner.manager, {
                createdBy: actorUserId,
                residentId: member.residentId,
                changeType: "info_update",
                effectiveDate,
                previousValue: { relationship: previousRelationship },
                newValue: { relationship: member.relationship },
                details: { source: "household_management", householdId, action: "update_relationship", householdChangeRecorded: true }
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
}
