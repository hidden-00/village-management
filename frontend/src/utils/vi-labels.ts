
export const GENDER_LABELS: Record<string, string> = {
  male: "Nam",
  female: "Nữ",
  other: "Khác",
};

export const MARITAL_STATUS_LABELS: Record<string, string> = {
  single: "Độc thân",
  married: "Đã kết hôn",
  divorced: "Đã ly hôn",
  widowed: "Góa",
  other: "Khác",
};

export const RESIDENT_STATUS_LABELS: Record<string, string> = {
  active: "Đang cư trú",
  deceased: "Đã mất",
  moved_out: "Đã chuyển đi",
  archived: "Đã lưu trữ",
};

export const HOUSEHOLD_STATUS_LABELS: Record<string, string> = {
  active: "Đang hoạt động",
  separated: "Đã tách hộ",
  archived: "Đã lưu trữ",
};

export const RELATIONSHIP_LABELS: Record<string, string> = {
  head: "Chủ hộ",
  spouse: "Vợ/Chồng",
  husband: "Chồng",
  wife: "Vợ",
  child: "Con",
  father: "Cha",
  mother: "Mẹ",
  grandparent: "Ông/Bà",
  grandchild: "Cháu",
  sibling: "Anh/Chị/Em",
  other: "Khác",
};

export const labelOf = (
  labels: Record<string, string>,
  value?: string | null,
): string => {
  if (!value) return "Chưa cập nhật";
  return labels[value] ?? value;
};
