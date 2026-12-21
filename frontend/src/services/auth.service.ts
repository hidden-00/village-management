
import api from "./api";
import type { AuthResponse, AuthUser } from "../types/auth";

let accessToken: string | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function getAccessToken() {
  return accessToken;
}

export async function login(
  username: string,
  password: string
): Promise<AuthUser> {
  const { data } = await api.post<AuthResponse>("/auth/login", {
    username,
    password
  });

  setAccessToken(data.data.accessToken);
  return data.data.user;
}

export async function refreshSession(): Promise<AuthUser> {
  const { data } = await api.post<AuthResponse>("/auth/refresh");

  setAccessToken(data.data.accessToken);
  return data.data.user;
}

export async function logout() {
  try {
    await api.post("/auth/logout");
  } finally {
    setAccessToken(null);
  }
}
