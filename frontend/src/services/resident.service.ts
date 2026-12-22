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

export async function archiveResident(id: string): Promise<void> {
  await api.patch<ApiResponse<unknown>>(`/residents/${id}/archive`, {}, authConfig());
}
