
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn
} from "typeorm";

import { Resident } from "../residents/resident.entity";

@Entity("resident_changes")
export class ResidentChange {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "resident_id", type: "uuid" })
  residentId!: string;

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

  @Column({ type: "text", nullable: true })
  notes?: string;

  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy?: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @ManyToOne(() => Resident, resident => resident.changes)
  @JoinColumn({ name: "resident_id" })
  resident!: Resident;
}
