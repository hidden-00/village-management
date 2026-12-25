
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import crypto from "crypto";
import {
  IsNull,
  LessThan,
  Repository
} from "typeorm";

import { AppDataSource } from "../../config/database";
import { User } from "./entities/user.entity";
import { RefreshToken } from "./entities/refresh-token.entity";
import { SafeUser } from "./auth.types";

const ACCESS_SECRET = process.env.JWT_ACCESS_SECRET;

if (!ACCESS_SECRET || ACCESS_SECRET.length < 64) {
  throw new Error("JWT_ACCESS_SECRET must contain at least 64 characters");
}

const REFRESH_DAYS = Number(process.env.JWT_REFRESH_DAYS || 30);

export class AuthService {
  private get userRepository(): Repository<User> {
    return AppDataSource.getRepository(User);
  }

  private get refreshRepository(): Repository<RefreshToken> {
    return AppDataSource.getRepository(RefreshToken);
  }

  private toSafeUser(user: User): SafeUser {
    const roles = user.roles || [];

    const permissions = [
      ...new Set(
        roles.flatMap(role =>
          (role.permissions || []).map(permission => permission.code)
        )
      )
    ];

    return {
      id: user.id,
      username: user.username,
      fullName: user.fullName,
      roles: roles.map(role => role.code),
      permissions,
      mustChangePassword: user.mustChangePassword
    };
  }

  private createAccessToken(user: User): string {
    return jwt.sign(
      { sub: user.id },
      ACCESS_SECRET as string,
      { expiresIn: "15m" }
    );
  }

  private hashRefreshToken(token: string): string {
    return crypto.createHash("sha256").update(token).digest("hex");
  }

  private async createRefreshToken(
    user: User,
    userAgent?: string,
    ipAddress?: string
  ): Promise<string> {
    const rawToken = crypto.randomBytes(64).toString("hex");

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_DAYS);

    const token = this.refreshRepository.create({
      userId: user.id,
      tokenHash: this.hashRefreshToken(rawToken),
      expiresAt,
      revokedAt: null,
      userAgent: userAgent || null,
      ipAddress: ipAddress || null
    });

    await this.refreshRepository.save(token);

    return rawToken;
  }

  private async loadUser(userId: string): Promise<User | null> {
    return this.userRepository.findOne({
      where: { id: userId },
      relations: {
        roles: {
          permissions: true
        }
      }
    });
  }

  async login(
    username: string,
    password: string,
    userAgent?: string,
    ipAddress?: string
  ) {
    const normalizedUsername = username.trim().toLowerCase();

    const user = await this.userRepository
      .createQueryBuilder("user")
      .addSelect("user.passwordHash")
      .leftJoinAndSelect("user.roles", "role")
      .leftJoinAndSelect("role.permissions", "permission")
      .where("user.username = :username", {
        username: normalizedUsername
      })
      .getOne();

    if (!user) {
      throw new Error("INVALID_CREDENTIALS");
    }

    if (user.status !== "active") {
      throw new Error("ACCOUNT_DISABLED");
    }

    const passwordValid = await bcrypt.compare(
      password,
      user.passwordHash
    );

    if (!passwordValid) {
      throw new Error("INVALID_CREDENTIALS");
    }

    user.lastLoginAt = new Date();
    await this.userRepository.save(user);

    const accessToken = this.createAccessToken(user);
    const refreshToken = await this.createRefreshToken(
      user,
      userAgent,
      ipAddress
    );

    return {
      accessToken,
      refreshToken,
      user: this.toSafeUser(user)
    };
  }

  async refresh(
    rawToken: string,
    userAgent?: string,
    ipAddress?: string
  ) {
    if (!rawToken) {
      throw new Error("INVALID_REFRESH_TOKEN");
    }

    const tokenHash = this.hashRefreshToken(rawToken);

    const existingToken = await this.refreshRepository.findOne({
      where: {
        tokenHash,
        revokedAt: IsNull()
      }
    });

    if (!existingToken || existingToken.expiresAt <= new Date()) {
      throw new Error("INVALID_REFRESH_TOKEN");
    }

    const user = await this.loadUser(existingToken.userId);

    if (!user || user.status !== "active") {
      throw new Error("ACCOUNT_DISABLED");
    }

    // Rotate refresh token: revoke old token before issuing a new one.
    existingToken.revokedAt = new Date();
    await this.refreshRepository.save(existingToken);

    const newRefreshToken = await this.createRefreshToken(
      user,
      userAgent,
      ipAddress
    );

    return {
      accessToken: this.createAccessToken(user),
      refreshToken: newRefreshToken,
      user: this.toSafeUser(user)
    };
  }

  async logout(rawToken?: string): Promise<void> {
    if (!rawToken) return;

    const tokenHash = this.hashRefreshToken(rawToken);

    await this.refreshRepository.update(
      {
        tokenHash,
        revokedAt: IsNull()
      },
      {
        revokedAt: new Date()
      }
    );
  }

  async getCurrentUser(userId: string): Promise<SafeUser | null> {
    const user = await this.loadUser(userId);

    if (!user || user.status !== "active") {
      return null;
    }

    return this.toSafeUser(user);
  }

  async changePassword(userId: string, currentPassword: string, newPassword: string): Promise<void> {
    if (newPassword.length < 8) throw new Error("PASSWORD_TOO_SHORT");
    const user = await this.userRepository.createQueryBuilder("user")
      .addSelect("user.passwordHash")
      .where("user.id = :userId", { userId })
      .getOne();
    if (!user || user.status !== "active") throw new Error("ACCOUNT_DISABLED");
    const valid = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!valid) throw new Error("INVALID_CURRENT_PASSWORD");
    user.passwordHash = await bcrypt.hash(newPassword, 12);
    user.mustChangePassword = false;
    await this.userRepository.save(user);
  }

  async revokeExpiredTokens(): Promise<void> {
    await this.refreshRepository.delete({
      expiresAt: LessThan(new Date())
    });
  }
}
