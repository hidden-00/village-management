export type ReportType =
  | "elderly"
  | "children"
  | "residents_by_age"
  | "household_classification";

export type AgeFilterMode =
  | "range"
  | "exact"
  | "minimum"
  | "birthday_range";

export interface ReportFilters {
  mode?: AgeFilterMode;
  minAge?: number;
  maxAge?: number;
  age?: number;
  asOfDate?: string;
  startDate?: string;
  endDate?: string;
  classification?: string;
  hamlet?: string;
}

export interface ReportRequest {
  reportType: ReportType;
  filters?: ReportFilters;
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
