
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany
} from "typeorm";

import { HouseholdMember } from "../household-members/household-member.entity";
import { ResidentChange } from "../resident-changes/resident-change.entity";

@Entity("residents")
export class Resident {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "resident_code", type: "varchar", unique: true, length: 30 })
  residentCode!: string;

  @Column({ name: "full_name", type: "varchar", length: 150 })
  fullName!: string;

  @Column({ name: "normalized_name", type: "varchar", nullable: true, length: 150 })
  normalizedName?: string;

  @Column({ name: "birth_date", type: "date", nullable: true })
  birthDate?: string;

  @Column({ name: "gender", type: "varchar", length: 20, nullable: true })
  gender?: string;

  @Column({ name: "national_id", type: "varchar", length: 20, nullable: true })
  nationalId?: string;

  @Column({ name: "national_id_issue_date", type: "date", nullable: true })
  nationalIdIssueDate?: string;

  @Column({ name: "national_id_issue_place", type: "varchar", nullable: true, length: 150 })
  nationalIdIssuePlace?: string;

  @Column({ name: "place_of_origin", type: "text", nullable: true })
  placeOfOrigin?: string;

  @Column({ name: "place_of_birth", type: "text", nullable: true })
  placeOfBirth?: string;

  @Column({ name: "permanent_address", type: "text", nullable: true })
  permanentAddress?: string;

  @Column({ name: "temporary_address", type: "text", nullable: true })
  temporaryAddress?: string;

  @Column({ name: "ethnicity", type: "varchar", nullable: true, length: 100 })
  ethnicity?: string;

  @Column({ name: "nationality", type: "varchar", nullable: true, length: 100, default: "Việt Nam" })
  nationality?: string;

  @Column({ name: "religion", type: "varchar", nullable: true, length: 100 })
  religion?: string;

  @Column({ name: "occupation", type: "varchar", nullable: true, length: 150 })
  occupation?: string;

  @Column({ name: "workplace", type: "varchar", nullable: true, length: 150 })
  workplace?: string;

  @Column({ name: "phone", type: "varchar", nullable: true, length: 30 })
  phone?: string;

  @Column({ name: "email", type: "varchar", nullable: true, length: 150 })
  email?: string;

  @Column({ name: "marital_status", type: "varchar", nullable: true, length: 30 })
  maritalStatus?: string;

  @Column({ name: "status", type: "varchar", length: 30, default: "active" })
  status!: string;

  @Column({ name: "notes", type: "text", nullable: true })
  notes?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @Column({ name: "archived_at", type: "timestamptz", nullable: true })
  archivedAt?: Date | null;

  @OneToMany(() => HouseholdMember, member => member.resident)
  householdMemberships!: HouseholdMember[];

  @OneToMany(() => ResidentChange, change => change.resident)
  changes!: ResidentChange[];
}
