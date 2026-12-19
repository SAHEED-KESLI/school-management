import { mockLogin, mockRequestPasswordReset, mockResetPassword } from "@/lib/mock";
import api from "./client";

export interface LoginPayload {
  email: string;
  password: string;
}

export interface LoginResponse {
  access: string;
  refresh: string;
  /** Raw backend user shape (snake_case). Transformed to AuthUser in auth-context. */
  user: unknown;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  password: string;
}

/**
 * Real API transport by default (@/api/client). Set VITE_USE_MOCK_AUTH=true
 * to fall back to the in-memory mock layer (offline/review only).
 */
const USE_MOCK_AUTH = import.meta.env.VITE_USE_MOCK_AUTH === "true";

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
