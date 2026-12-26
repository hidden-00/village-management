import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import { IsNull, LessThan, Repository, EntityManager } from "typeorm";
import { AppDataSource } from "../../config/database";
import { User } from "./entities/user.entity";
import { RefreshToken } from "./entities/refresh-token.entity";
import { LoginSession } from "./entities/login-session.entity";
import { SafeUser } from "./auth.types";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;
if (!ACCESS_SECRET || ACCESS_SECRET.length < 64) throw new Error("JWT_ACCESS_SECRET must contain at least 64 characters");
const REFRESH_DAYS = Number(process.env.JWT_REFRESH_DAYS || 30);
const POLL_MINUTES = 10;

type RefreshResult = {
  accessToken: string;
  refreshToken: string;
  user: SafeUser;
};

type CachedRefresh = { result: RefreshResult; sessionId: string; expiresAt: number };

export class AuthService {
  // Giữ kết quả xoay token trong thời gian ngắn để các request F5 đồng thời
  // dùng cùng refresh token cũ nhận lại cùng một refresh token mới.
  private readonly refreshRotationCache = new Map<string, CachedRefresh>();
  private readonly refreshRotationGraceMs = 15_000;

  private async getCachedRefresh(oldTokenHash: string): Promise<RefreshResult | null> {
    const cached = this.refreshRotationCache.get(oldTokenHash);
    if (!cached) return null;
    if (cached.expiresAt <= Date.now()) {
      this.refreshRotationCache.delete(oldTokenHash);
      return null;
    }

    // Không bao giờ trả lại token đã xoay nếu phiên gốc đã bị đăng xuất/thu hồi.
    const session = await this.sessionRepository.findOne({
      where: { id: cached.sessionId, status: "active" }
    });
    if (!session || session.expiresAt <= new Date()) {
      this.refreshRotationCache.delete(oldTokenHash);
      return null;
    }
    return cached.result;
  }
  private get userRepository(): Repository<User> { return AppDataSource.getRepository(User); }
  private get refreshRepository(): Repository<RefreshToken> { return AppDataSource.getRepository(RefreshToken); }
  private get sessionRepository() { return AppDataSource.getRepository(LoginSession); }

  private toSafeUser(user: User): SafeUser {
    const roles = user.roles || [];
    return {
      id: user.id, username: user.username, fullName: user.fullName,
      roles: roles.map(role => role.code),
      permissions: [...new Set(roles.flatMap(role => (role.permissions || []).map(p => p.code)))],
      mustChangePassword: user.mustChangePassword
    };
  }

  private createAccessToken(user: User, sessionId: string): string {
    return jwt.sign({ sub: user.id, sid: sessionId }, ACCESS_SECRET as string, { expiresIn: "15m" });
  }

  private hash(value: string): string { return crypto.createHash("sha256").update(value).digest("hex"); }

  private async createRefreshToken(
    manager: EntityManager, user: User, sessionId: string, userAgent?: string, ipAddress?: string
  ): Promise<string> {
    const raw = crypto.randomBytes(64).toString("hex");
    const expiresAt = new Date(Date.now() + REFRESH_DAYS * 86400000);
    await manager.getRepository(RefreshToken).save(manager.getRepository(RefreshToken).create({
      userId: user.id, sessionId, tokenHash: this.hash(raw), expiresAt, revokedAt: null,
      userAgent: userAgent || null, ipAddress: ipAddress || null
    }));
    return raw;
  }

  private async loadUser(userId: string): Promise<User | null> {
    return this.userRepository.findOne({ where: { id: userId }, relations: { roles: { permissions: true } } });
  }

  private async revokeUserSessions(manager: EntityManager, userId: string, reason: string) {
    const now = new Date();
    await manager.getRepository(LoginSession).createQueryBuilder().update(LoginSession)
      .set({ status: "revoked", revokedAt: now, revokeReason: reason })
      .where("user_id = :userId AND status IN (:...statuses)", { userId, statuses: ["pending", "approved", "active"] }).execute();
    await manager.getRepository(RefreshToken).createQueryBuilder().update(RefreshToken)
      .set({ revokedAt: now }).where("user_id = :userId AND revoked_at IS NULL", { userId }).execute();
  }

  async login(username: string, password: string, userAgent?: string, ipAddress?: string) {
    const normalized = username.trim().toLowerCase();
    const candidate = await this.userRepository.createQueryBuilder("user").addSelect("user.passwordHash")
      .leftJoinAndSelect("user.roles", "role").leftJoinAndSelect("role.permissions", "permission")
      .where("user.username = :username", { username: normalized }).getOne();
    if (!candidate || !(await bcrypt.compare(password, candidate.passwordHash))) throw new Error("INVALID_CREDENTIALS");
    if (candidate.status !== "active") throw new Error("ACCOUNT_DISABLED");

    return AppDataSource.transaction(async manager => {
      const lockedUser = await manager.getRepository(User).createQueryBuilder("user")
        .setLock("pessimistic_write").where("user.id = :id", { id: candidate.id }).getOne();
      if (!lockedUser || lockedUser.status !== "active") throw new Error("ACCOUNT_DISABLED");
      const user = await manager.getRepository(User).findOne({
        where: { id: lockedUser.id }, relations: { roles: { permissions: true } }
      });
      if (!user || user.status !== "active") throw new Error("ACCOUNT_DISABLED");

      const isAdmin = (user.roles || []).some(r => r.code === "ADMIN");
      await this.revokeUserSessions(manager, user.id, "Đăng nhập từ thiết bị khác");

      const expiresAt = new Date(Date.now() + REFRESH_DAYS * 86400000);
      const sessionRepo = manager.getRepository(LoginSession);
      if (!isAdmin) {
        const pollToken = crypto.randomBytes(48).toString("hex");
        const pollExpiresAt = new Date(Date.now() + POLL_MINUTES * 60000);
        const session = sessionRepo.create({
          userId: user.id, status: "pending", userAgent: userAgent || null, ipAddress: ipAddress || null,
          pollTokenHash: this.hash(pollToken), pollExpiresAt, pollConsumedAt: null,
          approvedBy: null, approvedAt: null, deniedBy: null, deniedAt: null,
          revokedAt: null, revokeReason: null, lastActiveAt: null, expiresAt: pollExpiresAt
        });
        await sessionRepo.save(session);
        return { status: "pending" as const, pollToken, sessionId: session.id };
      }

      const session = await sessionRepo.save(sessionRepo.create({
        userId: user.id, status: "active", userAgent: userAgent || null, ipAddress: ipAddress || null,
        pollTokenHash: null, pollExpiresAt: null, pollConsumedAt: null, approvedBy: user.id,
        approvedAt: new Date(), deniedBy: null, deniedAt: null, revokedAt: null,
        revokeReason: null, lastActiveAt: new Date(), expiresAt
      }));
      user.lastLoginAt = new Date();
      await manager.getRepository(User).save(user);
      const refreshToken = await this.createRefreshToken(manager, user, session.id, userAgent, ipAddress);
      return { status: "authenticated" as const, accessToken: this.createAccessToken(user, session.id), refreshToken, user: this.toSafeUser(user) };
    });
  }

  async pollLogin(pollToken: string, userAgent?: string, ipAddress?: string) {
    if (!pollToken) throw new Error("INVALID_POLL_TOKEN");
    return AppDataSource.transaction(async manager => {
      const repo = manager.getRepository(LoginSession);
      const pollHash = this.hash(pollToken);
      // Lock in the same order as login(): user first, then session, avoiding deadlocks.
      const candidate = await repo.findOne({ where: { pollTokenHash: pollHash } });
      if (!candidate) throw new Error("POLL_EXPIRED");
      const lockedUser = await manager.getRepository(User).createQueryBuilder("user")
        .setLock("pessimistic_write").where("user.id = :id", { id: candidate.userId }).getOne();
      if (!lockedUser || lockedUser.status !== "active") throw new Error("ACCOUNT_DISABLED");
      const session = await repo.createQueryBuilder("s").setLock("pessimistic_write")
        .where("s.id = :id AND s.poll_token_hash = :hash", { id: candidate.id, hash: pollHash }).getOne();
      if (!session || session.pollConsumedAt || !session.pollExpiresAt || session.pollExpiresAt <= new Date()) throw new Error("POLL_EXPIRED");
      if (session.status === "pending") return { status: "pending" as const };
      if (session.status === "denied") return { status: "denied" as const };
      if (session.status !== "approved") throw new Error("LOGIN_REQUEST_INVALID");

      const user = await manager.getRepository(User).findOne({
        where: { id: session.userId }, relations: { roles: { permissions: true } }
      });
      if (!user || user.status !== "active") throw new Error("ACCOUNT_DISABLED");

      // Consume the approval token once and atomically activate this session.
      session.status = "active";
      session.pollConsumedAt = new Date();
      session.pollTokenHash = null;
      session.lastActiveAt = new Date();
      session.expiresAt = new Date(Date.now() + REFRESH_DAYS * 86400000);
      await repo.save(session);
      user.lastLoginAt = new Date();
      await manager.getRepository(User).save(user);
      const refreshToken = await this.createRefreshToken(manager, user, session.id, userAgent, ipAddress);
      return {
        status: "authenticated" as const,
        accessToken: this.createAccessToken(user, session.id),
        refreshToken, user: this.toSafeUser(user)
      };
    });
  }

  async refresh(rawToken: string, userAgent?: string, ipAddress?: string) {
    if (!rawToken) throw new Error("INVALID_REFRESH_TOKEN");
    const oldTokenHash = this.hash(rawToken);

    const cached = await this.getCachedRefresh(oldTokenHash);
    if (cached) return cached;

    try {
      const result = await AppDataSource.transaction(async manager => {
        const tokenRepo = manager.getRepository(RefreshToken);
        const token = await tokenRepo.createQueryBuilder("t").setLock("pessimistic_write")
          .where("t.token_hash = :hash", { hash: oldTokenHash }).getOne();
        if (!token || token.expiresAt <= new Date()) throw new Error("INVALID_REFRESH_TOKEN");

        // Token đã được xoay bởi request khác: kiểm tra cache sau transaction.
        if (token.revokedAt) throw new Error("REFRESH_ALREADY_ROTATED");

        const session = await manager.getRepository(LoginSession).findOne({
          where: { id: token.sessionId, userId: token.userId, status: "active" }
        });
        if (!session || session.expiresAt <= new Date()) throw new Error("INVALID_REFRESH_TOKEN");
        const user = await manager.getRepository(User).findOne({
          where: { id: token.userId, status: "active" }, relations: { roles: { permissions: true } }
        });
        if (!user) throw new Error("ACCOUNT_DISABLED");

        token.revokedAt = new Date();
        await tokenRepo.save(token);
        const nextRefresh = await this.createRefreshToken(manager, user, session.id, userAgent, ipAddress);
        session.lastActiveAt = new Date();
        session.expiresAt = new Date(Date.now() + REFRESH_DAYS * 86400000);
        await manager.getRepository(LoginSession).save(session);
        return {
          sessionId: session.id,
          response: {
            accessToken: this.createAccessToken(user, session.id),
            refreshToken: nextRefresh,
            user: this.toSafeUser(user)
          } as RefreshResult
        };
      });

      this.refreshRotationCache.set(oldTokenHash, {
        result: result.response,
        sessionId: result.sessionId,
        expiresAt: Date.now() + this.refreshRotationGraceMs
      });
      // Dọn cache cũ để bộ nhớ không tăng vô hạn.
      for (const [key, value] of this.refreshRotationCache) {
        if (value.expiresAt <= Date.now()) this.refreshRotationCache.delete(key);
      }
      return result.response;
    } catch (error) {
      if (error instanceof Error && error.message === "REFRESH_ALREADY_ROTATED") {
        const rotated = await this.getCachedRefresh(oldTokenHash);
        if (rotated) return rotated;
      }
      throw error;
    }
  }

  async logout(rawToken?: string, sessionId?: string): Promise<void> {
    const now = new Date();
    await AppDataSource.transaction(async manager => {
      if (sessionId) {
        await manager.getRepository(LoginSession).update({ id: sessionId, status: "active" }, { status: "revoked", revokedAt: now, revokeReason: "Người dùng đăng xuất" });
        await manager.getRepository(RefreshToken).createQueryBuilder().update(RefreshToken).set({ revokedAt: now })
          .where("session_id = :sessionId AND revoked_at IS NULL", { sessionId }).execute();
      }
      if (rawToken) {
        const token = await manager.getRepository(RefreshToken).findOne({ where: { tokenHash: this.hash(rawToken), revokedAt: IsNull() } });
        if (token) {
          await manager.getRepository(LoginSession).update({ id: token.sessionId, status: "active" }, {
            status: "revoked", revokedAt: now, revokeReason: "Người dùng đăng xuất"
          });
          await manager.getRepository(RefreshToken).createQueryBuilder().update(RefreshToken).set({ revokedAt: now })
            .where("session_id = :sessionId AND revoked_at IS NULL", { sessionId: token.sessionId }).execute();
        }
      }
    });
  }

  async getCurrentUser(userId: string): Promise<SafeUser | null> {
    const user = await this.loadUser(userId);
    return user && user.status === "active" ? this.toSafeUser(user) : null;
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    if (newPassword.length < 8) throw new Error("PASSWORD_TOO_SHORT");
    const user = await this.userRepository.createQueryBuilder("user").addSelect("user.passwordHash").where("user.id = :userId", { userId }).getOne();
    if (!user || user.status !== "active") throw new Error("ACCOUNT_DISABLED");
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw new Error("INVALID_CURRENT_PASSWORD");
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.mustChangePassword = false;
    await this.userRepository.save(user);
  }

  async approveLogin(sessionId: string, adminId: string) {
    return AppDataSource.transaction(async manager => {
      const repo = manager.getRepository(LoginSession);
      const session = await repo.createQueryBuilder("s").setLock("pessimistic_write").where("s.id=:id", { id: sessionId }).getOne();
      if (!session || session.status !== "pending" || !session.pollExpiresAt || session.pollExpiresAt <= new Date()) throw new Error("REQUEST_NOT_PENDING");
      const user = await manager.getRepository(User).findOne({ where: { id: session.userId, status: "active" } });
      if (!user) throw new Error("ACCOUNT_DISABLED");
      session.status = "approved"; session.approvedBy = adminId; session.approvedAt = new Date();
      await repo.save(session);
      return true;
    });
  }

  async denyLogin(sessionId: string, adminId: string) {
    return AppDataSource.transaction(async manager => {
      const repo = manager.getRepository(LoginSession);
      const session = await repo.createQueryBuilder("s").setLock("pessimistic_write")
        .where("s.id=:id", { id: sessionId }).getOne();
      if (!session || session.status !== "pending") throw new Error("REQUEST_NOT_PENDING");
      session.status = "denied";
      session.deniedBy = adminId;
      session.deniedAt = new Date();
      await repo.save(session);
      return true;
    });
  }

  async listLoginRequests() {
    await this.sessionRepository.createQueryBuilder().update(LoginSession).set({ status: "expired" })
      .where("status IN ('pending','approved') AND expires_at <= NOW()").execute();
    const rows = await this.sessionRepository.find({
      where: { status: "pending" }, relations: { user: true }, order: { createdAt: "ASC" }
    });
    return rows.map(s => ({
      id: s.id, username: s.user.username, fullName: s.user.fullName,
      userAgent: s.userAgent, ipAddress: s.ipAddress, requestedAt: s.createdAt,
      expiresAt: s.pollExpiresAt
    }));
  }

  async listSessions() {
    await this.sessionRepository.createQueryBuilder().update(LoginSession).set({ status: "expired" })
      .where("status IN ('pending','approved','active') AND expires_at <= NOW()").execute();
    const rows = await this.sessionRepository.find({
      relations: { user: true }, order: { createdAt: "DESC" }, take: 200
    });
    return rows.map(s => ({
      id: s.id, userId: s.userId, username: s.user.username, fullName: s.user.fullName,
      status: s.status, userAgent: s.userAgent, ipAddress: s.ipAddress,
      requestedAt: s.createdAt, lastActiveAt: s.lastActiveAt, expiresAt: s.expiresAt,
      revokeReason: s.revokeReason
    }));
  }

  async revokeSession(sessionId: string, actorId: string) {
    const session = await this.sessionRepository.findOne({ where: { id: sessionId } });
    if (!session || ["revoked", "denied", "expired"].includes(session.status)) throw new Error("SESSION_NOT_FOUND");
    const now = new Date();
    await AppDataSource.transaction(async manager => {
      await manager.getRepository(LoginSession).update({ id: sessionId }, {
        status: "revoked", revokedAt: now, revokeReason: actorId === session.userId ? "Người dùng đăng xuất" : "Thu hồi bởi quản trị viên"
      });
      await manager.getRepository(RefreshToken).createQueryBuilder().update(RefreshToken).set({ revokedAt: now })
        .where("session_id = :sessionId AND revoked_at IS NULL", { sessionId }).execute();
    });
  }

  async revokeExpiredTokens(): Promise<void> {
    await this.refreshRepository.delete({ expiresAt: LessThan(new Date()) });
    await this.sessionRepository.createQueryBuilder().update(LoginSession)
      .set({ status: "expired" }).where("status IN ('pending','approved','active') AND expires_at < NOW()").execute();
  }
}
