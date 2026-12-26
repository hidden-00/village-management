
export type Gender = "male" | "female" | "other";

export type MaritalStatus =
  | "single"
  | "married"
  | "divorced"
  | "widowed"
  | "other";

export type ResidentStatus =
  | "active"
  | "deceased"
  | "moved_out"
  | "archived";

export interface Resident {
  id: string;
  residentCode: string;
  fullName: string;
  normalizedName?: string | null;
  birthDate: string | null;
  gender: Gender | null;
  nationalId: string | null;
  nationalIdIssueDate?: string | null;
  nationalIdIssuePlace?: string | null;
  placeOfOrigin?: string | null;
  placeOfBirth?: string | null;
  permanentAddress?: string | null;
  temporaryAddress?: string | null;
  ethnicity?: string | null;
  nationality?: string | null;
  religion?: string | null;
  occupation?: string | null;
  workplace?: string | null;
  phone?: string | null;
  email?: string | null;
  maritalStatus: MaritalStatus | null;
  status: ResidentStatus;
  archivedAt?: string | null;
  notes?: string | null;
}

export type ResidentFormData = Omit<
  Resident,
  "id" | "residentCode" | "normalizedName" | "archivedAt"
> & {
  residentCode?: string;
};
