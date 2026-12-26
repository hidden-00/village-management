
import api from "./api";
import { getAccessToken } from "./auth.service";

export interface Household {
  id: string;
  householdCode: string;
  address: string;
  hamlet?: string;
  householdType?: string;
  status: string;
  notes?: string;
  memberCount?: number;
  members?: HouseholdMember[];
  createdAt?: string;
  updatedAt?: string;
}

export interface HouseholdMember {
  id: string;
  householdId: string;
  residentId: string;
  relationship: string;
  isHead: boolean;
  startDate: string;
  endDate?: string | null;
  notes?: string;
  resident?: {
    id: string;
    residentCode: string;
    fullName: string;
    birthDate?: string;
    gender?: string;
    nationalId?: string;
    phone?: string;
  };
}

export interface HouseholdQuery {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  householdType?: string;
}

export interface HouseholdListResponse {
  data: Household[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface HouseholdPayload {
  householdCode: string;
  address: string;
  hamlet?: string;
  householdType?: string;
  notes?: string;
  status?: string;
}

export interface AddMemberPayload {
  residentId: string;
  relationship: string;
  startDate?: string;
  isHead?: boolean;
  notes?: string;
}

function authConfig() {
  const token = getAccessToken();

  return {
    headers: token
      ? { Authorization: `Bearer ${token}` }
      : {}
  };
}

export const getHouseholds = async (params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  householdType?: string;
}): Promise<HouseholdListResponse> => {
  const response = await api.get("/households", {
    params,
    ...authConfig()
  });

  return {
    data: Array.isArray(response.data.data)
      ? response.data.data
      : [],
    pagination: response.data.pagination
  };
};

export async function getHouseholdById(
  id: string
): Promise<Household> {
  const response = await api.get(
    `/households/${id}`,
    authConfig()
  );

  return response.data.data;
}

export async function createHousehold(
  payload: HouseholdPayload
): Promise<Household> {
  const response = await api.post(
    "/households",
    payload,
    authConfig()
  );

  return response.data.data;
}

export async function updateHousehold(
  id: string,
  payload: HouseholdPayload
): Promise<Household> {
  const response = await api.patch(
    `/households/${id}`,
    payload,
    authConfig()
  );

  return response.data.data;
}

export async function addHouseholdMember(
  householdId: string,
  payload: AddMemberPayload
) {
  const response = await api.post(
    `/households/${householdId}/members`,
    payload,
    authConfig()
  );

  return response.data.data;
}

export async function removeHouseholdMember(
  householdId: string,
  memberId: string,
  payload: {
    effectiveDate?: string;
    changeType?: "move_out" | "death";
    documentNumber?: string;
    documentDate?: string;
    notes?: string;
  } = {}
) {
  const response = await api.patch(
    `/households/${householdId}/members/${memberId}/end`,
    payload,
    authConfig()
  );

  return response.data.data;
}

export async function changeHouseholdHead(
  householdId: string,
  memberId: string
) {
  const response = await api.patch(
    `/households/${householdId}/members/${memberId}/head`,
    {},
    authConfig()
  );

  return response.data.data;
}

export interface ResidentLookupItem {
  id: string;
  residentCode: string;
  fullName: string;
  nationalId?: string;
  birthDate?: string;
  gender?: string;
  phone?: string;
  permanentAddress?: string;
  status: string;
}

export async function searchResidents(
  keyword: string
): Promise<ResidentLookupItem[]> {
  const response = await api.get("/residents", {
    params: {
      search: keyword,
      page: 1,
      limit: 100
    },
    ...authConfig()
  });

  const items: ResidentLookupItem[] = response.data.data.items || [];
  return items
    .filter(item => item.status === "active" || item.status === "moved_out")
    .slice(0, 10);
}

export async function updateHouseholdMemberRelationship(
  householdId: string,
  memberId: string,
  relationship: string
) {
  const response = await api.patch(
    `/households/${householdId}/members/${memberId}/relationship`,
    { relationship },
    authConfig()
  );

  return response.data.data;
}

export interface BirthRegistrationPayload {
  fullName: string;
  birthDate: string;
  gender?: string;
  relationship?: string;
  effectiveDate?: string;
  documentNumber?: string;
  documentDate?: string;
  notes?: string;
}

export async function registerBirth(
  householdId: string,
  payload: BirthRegistrationPayload
) {
  const response = await api.post(
    `/households/${householdId}/birth`,
    payload,
    authConfig()
  );
  return response.data.data;
}

export interface SplitHouseholdPayload {
  address: string;
  hamlet?: string;
  householdType?: string;
  memberIds: string[];
  newHeadMemberId: string;
  replacementHeadMemberId?: string;
  effectiveDate: string;
  notes?: string;
}

export async function splitHousehold(
  householdId: string,
  payload: SplitHouseholdPayload
) {
  const response = await api.post(
    `/households/${householdId}/split`,
    payload,
    authConfig()
  );
  return response.data.data;
}

export async function mergeHousehold(
  targetHouseholdId: string,
  payload: {
    sourceHouseholdId: string;
    effectiveDate: string;
    notes?: string;
  }
) {
  const response = await api.post(
    `/households/${targetHouseholdId}/merge`,
    payload,
    authConfig()
  );
  return response.data.data;
}

export async function exportHouseholdsExcel(): Promise<void> {
  const response = await api.get("/households/export/excel", { ...authConfig(), responseType: "blob" });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = "danh-sach-ho-dan.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
