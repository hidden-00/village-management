export interface AuthUser {
  id: string;
  username: string;
  fullName: string;
  roles: string[];
  permissions: string[];
  mustChangePassword: boolean;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  status?: "authenticated" | "pending";
  data: { accessToken: string; user: AuthUser };
}

export interface PendingLoginResponse {
  success: boolean;
  status: "pending" | "denied";
  data?: { pollToken?: string; sessionId?: string };
}
