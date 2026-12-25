
import { Request } from "express";

export interface AuthContext {
  userId: string;
  username: string;
  roles: string[];
  permissions: string[];
  mustChangePassword?: boolean;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export interface LoginInput {
  username: string;
  password: string;
}

export interface SafeUser {
  id: string;
  username: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  mustChangePassword: boolean;
}

export type AuthenticatedRequest = Request & {
  auth: AuthContext;
}
