
import { randomUUID } from "crypto";
import { AppDataSource } from "../../config/database";
import { Household } from "./household.entity";
import { HouseholdMember } from "../household-members/household-member.entity";
import { Resident } from "../residents/resident.entity";
import { IsNull } from "typeorm";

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

    // Tạo hộ gia đình
    async create(data: {
        address: string;
        hamlet?: string;
        householdType?: string;
        notes?: string;
    }) {
        if (!data.address?.trim()) {
            throw new Error("Địa chỉ hộ gia đình không được để trống");
        }

        const household = this.householdRepo.create({
            householdCode: `HK-${randomUUID().slice(0, 8).toUpperCase()}`,
            address: data.address.trim(),
            hamlet: data.hamlet?.trim() || undefined,
            householdType: data.householdType || undefined,
            notes: data.notes?.trim() || undefined,
            status: "active"
        });

        return this.householdRepo.save(household);
    }

    // Cập nhật thông tin hộ
    async update(
        id: string,
        data: {
            address?: string;
            hamlet?: string;
            householdType?: string;
            notes?: string;
            status?: string;
        }
    ) {
        const household = await this.householdRepo.findOne({
            where: { id, archivedAt: IsNull() }
        });

        if (!household) {
            throw Object.assign(new Error("Không tìm thấy hộ gia đình"), {
                statusCode: 404
            });
        }

        if (data.address !== undefined) {
            if (!data.address.trim()) {
                throw new Error("Địa chỉ không được để trống");
            }
            household.address = data.address.trim();
        }

        if (data.hamlet !== undefined) {
            household.hamlet = data.hamlet.trim() || undefined;
        }

        if (data.householdType !== undefined) {
            household.householdType = data.householdType || undefined;
        }

        if (data.notes !== undefined) {
            household.notes = data.notes.trim() || undefined;
        }

        if (data.status !== undefined) {
            if (!["active", "separated"].includes(data.status)) {
                throw new Error("Trạng thái hộ gia đình không hợp lệ");
            }
            household.status = data.status;
        }

        return this.householdRepo.save(household);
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
        }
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
                where: { id: data.residentId }
            });

            if (!resident || resident.archivedAt || resident.status !== "active") {
                throw new Error("Nhân khẩu không tồn tại hoặc không còn hoạt động");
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

            if (data.isHead) {
                await runner.manager.update(
                    HouseholdMember,
                    { householdId, endDate: IsNull() },
                    { isHead: false }
                );
            }

            const member = runner.manager.create(HouseholdMember, {
                householdId,
                residentId: data.residentId,
                relationship: data.relationship.trim(),
                startDate: data.startDate || new Date().toISOString().slice(0, 10),
                isHead: data.isHead === true,
                notes: data.notes?.trim() || undefined
            });

            const saved = await runner.manager.save(member);

            await runner.commitTransaction();
            return saved;
        } catch (error) {
            await runner.rollbackTransaction();
            throw error;
        } finally {
            await runner.release();
        }
    }

    // Kết thúc tư cách thành viên trong hộ
    // Kết thúc tư cách thành viên trong hộ
    async removeMember(householdId: string, memberId: string) {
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

            member.endDate = new Date().toISOString().slice(0, 10);

            const saved = await runner.manager.save(HouseholdMember, member);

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
    async changeHead(householdId: string, memberId: string) {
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

            // Bỏ quyền chủ hộ của tất cả thành viên hiện tại.
            await runner.manager
                .createQueryBuilder()
                .update(HouseholdMember)
                .set({ isHead: false })
                .where("household_id = :householdId", { householdId })
                .andWhere("end_date IS NULL")
                .execute();

            // Chuyển quyền cho thành viên mới.
            member.isHead = true;

            const saved = await runner.manager.save(
                HouseholdMember,
                member
            );

            await runner.commitTransaction();

            return saved;
        } catch (error) {
            await runner.rollbackTransaction();
            throw error;
        } finally {
            await runner.release();
        }
    }

    // Lưu trữ hộ gia đình
    async archive(id: string) {
        const household = await this.householdRepo.findOne({
            where: { id }
        });

        if (!household || household.archivedAt) {
            throw Object.assign(new Error("Không tìm thấy hộ gia đình"), {
                statusCode: 404
            });
        }

        const activeMembers = await AppDataSource
            .getRepository(HouseholdMember)
            .count({
                where: {
                    householdId: id,
                    endDate: undefined
                }
            });

        if (activeMembers > 0) {
            throw new Error(
                "Hộ vẫn còn thành viên. Hãy chuyển hoặc kết thúc tư cách thành viên trước khi lưu trữ."
            );
        }

        household.status = "archived";
        household.archivedAt = new Date();

        return this.householdRepo.save(household);
    }

    // Cập nhật quan hệ của thành viên với chủ hộ
    async updateMemberRelationship(
        householdId: string,
        memberId: string,
        relationship: string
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

            // Chỉ cập nhật quan hệ, không thay đổi quyền chủ hộ.
            member.relationship = relationship.trim();

            const saved = await runner.manager.save(
                HouseholdMember,
                member
            );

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
