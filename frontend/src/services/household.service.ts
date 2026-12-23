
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
  const response = await api.get("/households", { params });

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
  memberId: string
) {
  const response = await api.patch(
    `/households/${householdId}/members/${memberId}/end`,
    {},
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
      limit: 10,
      status: "active"
    }
  });

  return response.data.data.items || [];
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
