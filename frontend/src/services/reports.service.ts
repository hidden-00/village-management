import api from "./api";

export type ReportType =
  | "elderly"
  | "children"
  | "residents_by_age"
  | "household_classification";

export interface ReportFilters {
  mode?: "range" | "exact" | "minimum" | "birthday_range";
  minAge?: number;
  maxAge?: number;
  age?: number;
  asOfDate?: string;
  startDate?: string;
  endDate?: string;
  classification?: string;
  hamlet?: string;
}

export interface ReportColumn {
  key: string;
  label: string;
}

export interface ReportResult {
  reportType: ReportType;
  title: string;
  asOfDate: string;
  columns: ReportColumn[];
  rows: Record<string, unknown>[];
  total: number;
}

export interface ReportRequest {
  reportType: ReportType;
  filters: ReportFilters;
}

export interface ReportHouseholdOption {
  id: string;
  householdCode: string;
  address: string;
  hamlet?: string;
  status: string;
}

export async function previewReport(request: ReportRequest): Promise<ReportResult> {
  const response = await api.post("/reports/preview", request);
  return response.data.data;
}

export async function exportReportCsv(request: ReportRequest): Promise<Blob> {
  const response = await api.post("/reports/export/csv", request, {
    responseType: "blob"
  });
  return response.data;
}

export async function searchReportHouseholds(keyword: string): Promise<ReportHouseholdOption[]> {
  const response = await api.get("/households", {
    params: { page: 1, limit: 100, search: keyword, status: "active" }
  });
  const rows = response.data.data;
  return Array.isArray(rows) ? rows : [];
}

export async function saveHouseholdClassification(payload: {
  householdId: string;
  classification: string;
  effectiveFrom: string;
  decisionNumber?: string;
  decisionDate?: string;
  notes?: string;
}) {
  const response = await api.post("/reports/household-classifications", payload);
  return response.data.data;
}
