
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn
} from "typeorm";

import { Household } from "../households/household.entity";
import { Resident } from "../residents/resident.entity";

@Entity("household_changes")
export class HouseholdChange {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  // Hộ gia đình liên quan
  @Column({ name: "household_id", type: "uuid" })
  householdId!: string;

  @ManyToOne(() => Household, household => household.changes)
  @JoinColumn({ name: "household_id" })
  household!: Household;

  // Nhân khẩu liên quan (có thể không có nếu là biến động cấp hộ)
  @Column({ name: "resident_id", type: "uuid", nullable: true })
  residentId?: string | null;

  @ManyToOne(() => Resident, { nullable: true })
  @JoinColumn({ name: "resident_id" })
  resident?: Resident | null;

  // Loại biến động
  @Column({ name: "change_type", type: "varchar", length: 50 })
  changeType!: string;

  // Ngày phát sinh biến động
  @Column({ name: "effective_date", type: "date" })
  effectiveDate!: string;

  // Dữ liệu trước khi thay đổi
  @Column({ name: "previous_value", type: "jsonb", nullable: true })
  previousValue?: Record<string, unknown>;

  // Dữ liệu sau khi thay đổi
  @Column({ name: "new_value", type: "jsonb", nullable: true })
  newValue?: Record<string, unknown>;

  // Thông tin bổ sung
  @Column({ type: "jsonb", nullable: true })
  details?: Record<string, unknown>;

  // Số giấy tờ liên quan
  @Column({
    name: "document_number",
    type: "varchar",
    nullable: true,
    length: 100
  })
  documentNumber?: string;

  // Ngày cấp giấy tờ
  @Column({ name: "document_date", type: "date", nullable: true })
  documentDate?: string;

  @Column({ name: "notes", type: "text", nullable: true })
  notes?: string;

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy?: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;
}
