import { EntityManager } from "typeorm";
import { HouseholdChange } from "./household-change.entity";
import { ResidentChange } from "../resident-changes/resident-change.entity";

export interface ChangeRecord {
  householdId: string;
  residentId?: string | null;
  changeType: string;
  effectiveDate: string;
  previousValue?: Record<string, unknown> | null;
  newValue?: Record<string, unknown> | null;
  details?: Record<string, unknown> | null;
  documentNumber?: string | null;
  documentDate?: string | null;
  notes?: string | null;
  createdBy?: string | null;
}

export async function recordHouseholdChange(
  manager: EntityManager,
  data: ChangeRecord
): Promise<HouseholdChange> {
  const repository = manager.getRepository(HouseholdChange);
  const change = repository.create({
    householdId: data.householdId,
    residentId: data.residentId || null,
    changeType: data.changeType,
    effectiveDate: data.effectiveDate,
    previousValue: data.previousValue ?? undefined,
    newValue: data.newValue ?? undefined,
    details: data.details ?? undefined,
    documentNumber: data.documentNumber || undefined,
    documentDate: data.documentDate || undefined,
    notes: data.notes || undefined,
    createdBy: data.createdBy || null
  });
  return repository.save(change);
}

export async function recordResidentChange(
  manager: EntityManager,
  data: Omit<ChangeRecord, "householdId">
): Promise<ResidentChange> {
  if (!data.residentId) {
    throw new Error("Thiếu nhân khẩu khi ghi lịch sử biến động.");
  }

  const repository = manager.getRepository(ResidentChange);
  const change = repository.create({
    residentId: data.residentId,
    changeType: data.changeType,
    effectiveDate: data.effectiveDate,
    previousValue: data.previousValue ?? undefined,
    newValue: data.newValue ?? undefined,
    details: data.details ?? undefined,
    documentNumber: data.documentNumber || undefined,
    documentDate: data.documentDate || undefined,
    notes: data.notes || undefined,
    createdBy: data.createdBy || null
  });
  return repository.save(change);
}
