import api from "./api";
import { getAccessToken } from "./auth.service";

interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

export interface DashboardStats {
  totalResidents: number;
  totalHouseholds: number;
  newResidentsThisMonth: number;
  residentChangesThisMonth: number;
  gender?: Array<{ value: string | null; count: number | string }>;
  activeResidents?: number;
}

export async function getDashboardStats(): Promise<DashboardStats> {
  const token = getAccessToken();
  const response = await api.get<ApiResponse<DashboardStats>>("/dashboard/stats", {
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });

  return response.data.data;
}
