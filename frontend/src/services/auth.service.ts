
import api, { refreshSessionRequest } from "./api";
import type { AuthResponse, AuthUser } from "../types/auth";
import { setAccessToken, getAccessToken } from "./auth-token";

export { setAccessToken, getAccessToken };

export type LoginResult =
  | { status: "authenticated"; user: AuthUser }
  | { status: "pending"; pollToken: string };

export async function login(
  username: string,
  password: string
): Promise<LoginResult> {
  const response = await api.post(
    "/auth/login",
    { username, password },
    {
      validateStatus: status => status === 200 || status === 202
    }
  );

  if (response.data.status === "pending") {
    const pollToken = response.data.data?.pollToken;

    if (!pollToken) {
      throw new Error("Không nhận được mã theo dõi yêu cầu đăng nhập");
    }

    setAccessToken(null);

    return {
      status: "pending",
      pollToken
    };
  }

  const data = response.data as AuthResponse;

  setAccessToken(data.data.accessToken);

  return {
    status: "authenticated",
    user: data.data.user
  };
}

export async function pollLogin(
  pollToken: string
): Promise<
  | { status: "pending" }
  | { status: "denied" }
  | { status: "authenticated"; user: AuthUser }
> {
  const { data } = await api.post("/auth/login/poll", {
    pollToken
  });

  if (data.status === "authenticated") {
    const result = data as AuthResponse;

    setAccessToken(result.data.accessToken);

    return {
      status: "authenticated",
      user: result.data.user
    };
  }

  return {
    status: data.status
  };
}

export async function refreshSession(): Promise<AuthUser> {
  // Không tự gọi /auth/refresh riêng nữa.
  // Luôn dùng chung Promise với Axios interceptor.
  const result = await refreshSessionRequest();

  return result.user;
}

export async function logout() {
  try {
    await api.post("/auth/logout");
  } finally {
    setAccessToken(null);
  }
}
