import { AppDataSource } from "../../config/database";
import { Resident } from "./resident.entity";
import { Household } from "../households/household.entity";
import { IsNull } from "typeorm";
import { createXlsx, type ExcelCell } from "../../utils/xlsx";

const GENDER_LABELS: Record<string, string> = { male: "Nam", female: "Nữ", other: "Khác" };
const RESIDENT_STATUS_LABELS: Record<string, string> = { active: "Đang cư trú", deceased: "Đã mất", moved_out: "Đã chuyển đi" };
const genderLabel = (value?: string | null) => GENDER_LABELS[value || ""] || value || "";
const residentStatusLabel = (value?: string | null) => RESIDENT_STATUS_LABELS[value || ""] || value || "";
const dateText = (value?: string | Date | null) => {
  if (!value) return "";
  const raw = value instanceof Date ? value.toISOString().slice(0, 10) : String(value).slice(0, 10);
  const [year, month, day] = raw.split("-");
  return year && month && day ? `${day}/${month}/${year}` : raw;
};

export async function exportResidentsExcel(): Promise<Buffer> {
  const residents = await AppDataSource.getRepository(Resident).find({
    where: { archivedAt: IsNull() },
    order: { fullName: "ASC", residentCode: "ASC" },
  });

  const rows: ExcelCell[][] = [[
    "STT", "Mã nhân khẩu", "Họ và tên", "Ngày, tháng, năm sinh", "Giới tính",
    "Số CCCD", "Dân tộc", "Quốc tịch", "Tôn giáo", "Nghề nghiệp",
    "Nơi làm việc", "Địa chỉ thường trú", "Địa chỉ tạm trú", "Số điện thoại",
    "Tình trạng hôn nhân", "Trạng thái", "Ghi chú",
  ]];
  residents.forEach((r, index) => rows.push([
    index + 1, r.residentCode, r.fullName, dateText(r.birthDate), genderLabel(r.gender),
    r.nationalId || "", r.ethnicity || "", r.nationality || "", r.religion || "",
    r.occupation || "", r.workplace || "", r.permanentAddress || "",
    r.temporaryAddress || "", r.phone || "", r.maritalStatus || "",
    residentStatusLabel(r.status), r.notes || "",
  ]));

  return createXlsx([{
    name: "Danh sách dân cư", rows,
    widths: [7, 16, 28, 20, 12, 18, 14, 14, 14, 20, 22, 32, 32, 16, 20, 16, 30],
    autoFilter: `A1:Q${Math.max(1, rows.length)}`,
  }]);
}

export async function exportHouseholdsExcel(): Promise<Buffer> {
  const households = await AppDataSource.getRepository(Household)
    .createQueryBuilder("household")
    .leftJoinAndSelect("household.members", "member", "member.endDate IS NULL")
    .leftJoinAndSelect("member.resident", "resident", "resident.archivedAt IS NULL")
    .where("household.archivedAt IS NULL")
    .orderBy("household.householdCode", "ASC")
    .addOrderBy("member.isHead", "DESC")
    .addOrderBy("resident.fullName", "ASC")
    .getMany();

  const rows: ExcelCell[][] = [[
    "Hộ", "Thành viên", "Quan hệ chủ hộ", "Ngày, tháng, năm sinh", "Giới tính",
    "Số CCCD", "Dân tộc", "Nghề nghiệp", "Địa chỉ", "Thôn/xóm", "Số điện thoại",
  ]];
  const merges: string[] = [];

  for (const household of households) {
    const members = (household.members || []).filter(m => m.resident && !m.resident.archivedAt);
    const householdName = members.find(m => m.isHead)?.resident?.fullName || household.householdCode;
    const startRow = rows.length + 1;
    const exportMembers = members.length ? members : [null];
    for (const member of exportMembers) {
      const resident = member?.resident;
      rows.push([
        householdName,
        resident?.fullName || "",
        member?.isHead ? "Chủ hộ" : (member?.relationship || ""),
        dateText(resident?.birthDate),
        genderLabel(resident?.gender),
        resident?.nationalId || "",
        resident?.ethnicity || "",
        resident?.occupation || "",
        household.address || "",
        household.hamlet || "",
        resident?.phone || "",
      ]);
    }
    const endRow = rows.length;
    if (endRow > startRow) merges.push(`A${startRow}:A${endRow}`);
  }

  return createXlsx([{
    name: "Danh sách hộ dân", rows, merges,
    widths: [18, 28, 20, 20, 12, 18, 14, 20, 32, 18, 16],
  }]);
}
