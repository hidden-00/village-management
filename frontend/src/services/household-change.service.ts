import api from "./api";
import { getAccessToken } from "./auth.service";

export type ChangeType =
  | "birth"
  | "death"
  | "move_in"
  | "move_out"
  | "household_split"
  | "household_merge"
  | "household_transfer"
  | "head_change"
  | "household_created"
  | "household_archived"
  | "profile_created"
  | "profile_archived"
  | "profile_restored"
  | "info_update";

export interface ChangeHousehold {
  id: string;
  householdCode: string;
  address: string;
}

export interface ChangeResident {
  id: string;
  residentCode?: string;
  fullName: string;
  birthDate?: string;
  gender?: string;
}

export interface HouseholdChange {
  id: string;
  householdId: string | null;
  residentId?: string | null;
  source?: "household" | "resident";
  changeType: ChangeType;
  effectiveDate: string;
  previousValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  details?: Record<string, unknown> | null;
  documentNumber?: string | null;
  documentDate?: string | null;
  notes?: string | null;
  createdAt: string;
  createdBy?: string | null;
  createdByName?: string | null;
  household?: ChangeHousehold | null;
  resident?: ChangeResident | null;
}

export interface ChangeFilters {
  page?: number;
  limit?: number;
  search?: string;
  changeType?: string;
  dateFrom?: string;
  dateTo?: string;
  householdId?: string;
}

export interface ChangeListResult {
  data: HouseholdChange[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

function authConfig() {
  const token = getAccessToken();
  return {
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  };
}

export async function getHouseholdChanges(
  filters: ChangeFilters = {}
): Promise<ChangeListResult> {
  const response = await api.get("/changes", {
    params: filters,
    ...authConfig()
  });
  return {
    data: Array.isArray(response.data.data) ? response.data.data : [],
    pagination: response.data.pagination
  };
}

export async function getHouseholdChangeById(id: string): Promise<HouseholdChange> {
  const response = await api.get(`/changes/${id}`, authConfig());
  return response.data.data;
}
