import {
  Entity, PrimaryGeneratedColumn, Column, CreateDateColumn, UpdateDateColumn,
  ManyToOne, JoinColumn, Index
} from "typeorm";
import { User } from "./user.entity";

export type LoginSessionStatus = "pending" | "approved" | "active" | "denied" | "revoked" | "expired";

@Entity("login_sessions")
@Index("idx_login_sessions_user_status", ["userId", "status"])
export class LoginSession {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ name: "user_id", type: "uuid" })
  userId!: string;

  @ManyToOne(() => User, { onDelete: "CASCADE" })
  @JoinColumn({ name: "user_id" })
  user!: User;

  @Column({ type: "varchar", length: 20, default: "pending" })
  status!: LoginSessionStatus;

  @Column({ name: "user_agent", type: "text", nullable: true })
  userAgent!: string | null;

  @Column({ name: "ip_address", type: "varchar", length: 100, nullable: true })
  ipAddress!: string | null;

  @Column({ name: "poll_token_hash", type: "varchar", length: 64, nullable: true, unique: true })
  pollTokenHash!: string | null;

  @Column({ name: "poll_expires_at", type: "timestamptz", nullable: true })
  pollExpiresAt!: Date | null;

  @Column({ name: "poll_consumed_at", type: "timestamptz", nullable: true })
  pollConsumedAt!: Date | null;

  @Column({ name: "approved_by", type: "uuid", nullable: true })
  approvedBy!: string | null;

  @Column({ name: "approved_at", type: "timestamptz", nullable: true })
  approvedAt!: Date | null;

  @Column({ name: "denied_by", type: "uuid", nullable: true })
  deniedBy!: string | null;

  @Column({ name: "denied_at", type: "timestamptz", nullable: true })
  deniedAt!: Date | null;

  @Column({ name: "revoked_at", type: "timestamptz", nullable: true })
  revokedAt!: Date | null;

  @Column({ name: "revoke_reason", type: "varchar", length: 255, nullable: true })
  revokeReason!: string | null;

  @Column({ name: "last_active_at", type: "timestamptz", nullable: true })
  lastActiveAt!: Date | null;

  @Column({ name: "expires_at", type: "timestamptz" })
  expiresAt!: Date;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
