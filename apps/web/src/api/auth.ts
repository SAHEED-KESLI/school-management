import type { AuthUser } from "@/types";
import { mockLogin, mockRequestPasswordReset, mockResetPassword } from "@/lib/mock";
import api from "./client";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  user: AuthUser;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  password: string;
}

/**
 * Mock mode is ON by default so the frontend-only build works without Django.
 * Set VITE_USE_MOCK_AUTH=false in .env once services/api is running.
 */
const USE_MOCK_AUTH = import.meta.env.VITE_USE_MOCK_AUTH !== "false";

/**
 * POST /api/v1/auth/login
 * Real transport goes through `@/api/client`; mock mode lives in `@/lib/mock`.
 */
export async function loginRequest(payload: LoginPayload): Promise<LoginResponse> {
  if (USE_MOCK_AUTH) {
    // TODO: Replace with real API - Phase Backend
    return mockLogin(payload.email, payload.password);
  }
  return api.post<LoginResponse>("/auth/login", payload, { skipAuth: true });
}

/** POST /api/v1/auth/forgot-password */
export async function forgotPasswordRequest(email: string): Promise<{ email: string; expiresInMinutes: number }> {
  if (USE_MOCK_AUTH) {
    // TODO: Replace with real API - Phase Backend
    return mockRequestPasswordReset(email);
  }
  return api.post<{ email: string; expiresInMinutes: number }>("/auth/forgot-password", { email }, { skipAuth: true });
}

/** POST /api/v1/auth/reset-password */
export async function resetPasswordRequest(payload: ResetPasswordPayload): Promise<{ reset: boolean }> {
  if (USE_MOCK_AUTH) {
    // TODO: Replace with real API - Phase Backend
    return mockResetPassword(payload);
  }
  return api.post<{ reset: boolean }>("/auth/reset-password", payload, { skipAuth: true });
}

export interface ForgotPasswordResponse {
  email: string;
  expiresInMinutes: number;
}
