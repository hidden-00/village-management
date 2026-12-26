import api from "./api";
import { getAccessToken } from "./auth.service";
import type { Resident, ResidentFormData } from "../types/resident";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface ResidentListResult {
  items: Resident[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface ResidentStats {
  total: number;
  active: number;
  gender: Array<{ value: string | null; count: number | string }>;
}

function authConfig() {
  const token = getAccessToken();
  return token ? { headers: { Authorization: `Bearer ${token}` } } : {};
}

export async function getResidents(params: {
  page?: number;
  limit?: number;
  search?: string;
  gender?: string;
  status?: string;
  archived?: boolean;
} = {}): Promise<ResidentListResult> {
  const response = await api.get<ApiResponse<ResidentListResult>>("/residents", {
    ...authConfig(),
    params,
  });
  return response.data.data;
}

export async function getResidentStats(): Promise<ResidentStats> {
  const response = await api.get<ApiResponse<ResidentStats>>("/residents/stats", authConfig());
  return response.data.data;
}

export async function getResident(id: string): Promise<Resident> {
  const response = await api.get<ApiResponse<Resident>>(`/residents/${id}`, authConfig());
  return response.data.data;
}

export async function createResident(data: ResidentFormData): Promise<Resident> {
  const response = await api.post<ApiResponse<Resident>>("/residents", data, authConfig());
  return response.data.data;
}

export async function updateResident(id: string, data: ResidentFormData): Promise<Resident> {
  const response = await api.patch<ApiResponse<Resident>>(`/residents/${id}`, data, authConfig());
  return response.data.data;
}

export async function archiveResident(id: string, reason?: string): Promise<void> {
  await api.patch<ApiResponse<unknown>>(`/residents/${id}/archive`, { reason }, authConfig());
}

export async function restoreResident(id: string, reason?: string): Promise<void> {
  await api.patch<ApiResponse<unknown>>(`/residents/${id}/restore`, { reason }, authConfig());
}

export interface ResidentHouseholdRecord {
  membershipId: string;
  householdId: string;
  householdCode: string;
  address: string;
  hamlet?: string | null;
  householdStatus: string;
  relationship: string;
  isHead: boolean;
  startDate: string;
  endDate: string | null;
  isCurrent: boolean;
}

export interface ResidentHouseholdInfo {
  resident: { id: string; residentCode: string; fullName: string; archivedAt: string | null; status: string };
  currentHousehold: ResidentHouseholdRecord | null;
  currentHouseholds: ResidentHouseholdRecord[];
  hasMultipleCurrentHouseholds: boolean;
  history: ResidentHouseholdRecord[];
}

export async function getResidentHouseholdHistory(id: string): Promise<ResidentHouseholdInfo> {
  const response = await api.get<ApiResponse<ResidentHouseholdInfo>>(
    `/residents/${id}/households`,
    authConfig(),
  );
  return response.data.data;
}

export async function exportResidentsExcel(): Promise<void> {
  const response = await api.get("/residents/export/excel", { ...authConfig(), responseType: "blob" });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = "danh-sach-dan-cu.xlsx";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
