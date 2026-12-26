
import axios, {
  type InternalAxiosRequestConfig
} from "axios";

import {
  getAccessToken,
  setAccessToken
} from "./auth-token";

import type { AuthUser } from "../types/auth";

const baseURL = import.meta.env.VITE_API_URL || "/api/v1";

const api = axios.create({
  baseURL,
  timeout: 15000,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json"
  }
});

interface RetryRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

interface RefreshResponse {
  success: boolean;
  data: {
    accessToken: string;
    user: AuthUser;
  };
}

export interface RefreshSessionResult {
  accessToken: string;
  user: AuthUser;
}

let refreshPromise: Promise<RefreshSessionResult> | null = null;

function performRefresh(): Promise<RefreshSessionResult> {
  const refreshUrl =
    `${baseURL.replace(/\/+$/, "")}/auth/refresh`;

  return axios
    .post<RefreshResponse>(
      refreshUrl,
      {},
      {
        withCredentials: true,
        timeout: 15000
      }
    )
    .then(response => {
      const accessToken = response.data.data.accessToken;
      const user = response.data.data.user;

      if (!accessToken || !user) {
        throw new Error("Dữ liệu refresh token không hợp lệ");
      }

      setAccessToken(accessToken);

      return { accessToken, user };
    })
    .catch(refreshError => {
      const status = refreshError?.response?.status;
      const code = refreshError?.response?.data?.code;

      if (status === 401 && code === "SESSION_REVOKED") {
        setAccessToken(null);
        window.dispatchEvent(new Event("auth:session-expired"));
      }

      throw refreshError;
    });
}

// Dùng chung Promise cho auth.service và Axios interceptor.
export function refreshSessionRequest(): Promise<RefreshSessionResult> {
  if (!refreshPromise) {
    refreshPromise = performRefresh().finally(() => {
      refreshPromise = null;
    });
  }

  return refreshPromise;
}

// Gắn Access Token vào request.
api.interceptors.request.use(config => {
  const token = getAccessToken();

  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  }

  return config;
});

// Tự động refresh khi Access Token hết hạn.
api.interceptors.response.use(
  response => response,

  async error => {
    const originalRequest = error.config as
      | RetryRequestConfig
      | undefined;

    if (!originalRequest || error.response?.status !== 401) {
      return Promise.reject(error);
    }

    const url = originalRequest.url || "";

    const excludedUrls = [
      "/auth/login",
      "/auth/login/poll",
      "/auth/refresh",
      "/auth/logout"
    ];

    if (
      excludedUrls.some(path => url.includes(path)) ||
      originalRequest._retry
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      const result = await refreshSessionRequest();

      originalRequest.headers.set(
        "Authorization",
        `Bearer ${result.accessToken}`
      );

      return api(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

export default api;
