
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn
} from "typeorm";

import { Resident } from "../residents/resident.entity";
import { Household } from "../households/household.entity";

@Entity("household_members")
export class HouseholdMember {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "household_id", type: "uuid" })
  householdId!: string;

  @Column({ name: "resident_id", type: "uuid" })
  residentId!: string;

  @Column({ name: "relationship", type: "varchar", length: 50 })
  relationship!: string;

  @Column({ name: "is_head", type: "boolean", default: false })
  isHead!: boolean;

  @Column({ name: "start_date", type: "date" })
  startDate!: string;

  @Column({ name: "end_date", type: "date", nullable: true })
  endDate?: string;

  @Column({ name: "notes", type: "text", nullable: true })
  notes?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @ManyToOne(() => Resident, resident => resident.householdMemberships)
  @JoinColumn({ name: "resident_id" })
  resident!: Resident;

  @ManyToOne(() => Household, household => household.members)
  @JoinColumn({ name: "household_id" })
  household!: Household;
}
