
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany
} from "typeorm";

import { HouseholdMember } from "../household-members/household-member.entity";
import { HouseholdChange } from "../household-changes/household-change.entity";

@Entity("households")
export class Household {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "household_code", type: "varchar", unique: true, length: 30 })
  householdCode!: string;

  @Column({ name: "address", type: "text" })
  address!: string;

  @Column({ name: "hamlet", type: "varchar", nullable: true, length: 150 })
  hamlet?: string;

  @Column({ name: "household_type", type: "varchar", nullable: true, length: 50 })
  householdType?: string;

  @Column({ name: "status", type: "varchar", length: 30, default: "active" })
  status!: string;

  @Column({ name: "notes", type: "text", nullable: true })
  notes?: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;

  @Column({ name: "archived_at", type: "timestamptz", nullable: true })
  archivedAt?: Date;

  @OneToMany(() => HouseholdMember, member => member.household)
  members!: HouseholdMember[];

  @OneToMany(() => HouseholdChange, change => change.household)
  changes!: HouseholdChange[];
}
