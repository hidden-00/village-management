
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn
} from "typeorm";

import { Household } from "../households/household.entity";

@Entity("household_changes")
export class HouseholdChange {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "household_id", type: "uuid" })
  householdId!: string;

  @Column({ name: "change_type", type: "varchar", length: 50 })
  changeType!: string;

  @Column({ name: "effective_date", type: "date" })
  effectiveDate!: string;

  @Column({ name: "previous_value", type: "jsonb", nullable: true })
  previousValue?: Record<string, unknown>;

  @Column({ name: "new_value", type: "jsonb", nullable: true })
  newValue?: Record<string, unknown>;

  @Column({ type: "jsonb", nullable: true })
  details?: Record<string, unknown>;

  @Column({ name: "document_number", type: "varchar", nullable: true, length: 100 })
  documentNumber?: string;

  @Column({ name: "document_date", type: "date", nullable: true })
  documentDate?: string;

  @Column({ name: "notes", type: "text", nullable: true })
  notes?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => Household, household => household.changes)
  @JoinColumn({ name: "household_id" })
  household!: Household;
}
