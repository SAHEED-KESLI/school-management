import {
  mockLogin,
  mockRegister,
  mockInvite,
  mockListInvitations,
  mockRevokeInvitation,
  mockListApprovalRequests,
  mockApproveRequest,
  mockRejectRequest,
  mockListSchools,
  mockCreateSchool,
  mockRequestPasswordReset,
  mockResetPassword,
} from "@/lib/mock";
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

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  role: "parent" | "student";
}

export interface RegisterResponse {
  access: string;
  refresh: string;
  user: unknown;
}

/** POST /api/v1/auth/invite — School Admin / Super Admin invites a user to a school. */
export interface InvitePayload {
  email: string;
  role: "teacher" | "parent" | "student";
  schoolId: string;
}

export interface InviteResponse {
  id: string;
  email: string;
  role: string;
  schoolId: string;
  status: "pending";
  token: string;
  expiresAt: string;
}

/** GET /api/v1/admin/invitations — List invitations for a school. */
export interface InvitationItem {
  id: string;
  email: string;
  role: string;
  schoolId: string;
  status: "pending" | "accepted" | "expired";
  createdAt: string;
  acceptedAt: string | null;
}

/** POST /api/v1/admin/invitations/:id/revoke — Revoke a pending invitation. */
export interface RevokeInvitationResponse {
  revoked: boolean;
}

/** GET /api/v1/admin/approvals — List pending self-enrollment approval requests. */
export interface ApprovalRequestItem {
  id: string;
  fullName: string;
  email: string;
  role: "parent" | "student";
  schoolId: string;
  schoolName: string;
  status: "pending";
  requestedAt: string;
}

/** POST /api/v1/admin/approvals/:id/approve — Approve a self-enrollment request. */
export interface ApproveRequestPayload {
  role: "parent" | "student";
}

export interface ApproveRequestResponse {
  id: string;
  status: "active";
}

/** POST /api/v1/admin/approvals/:id/reject — Reject a self-enrollment request. */
export interface RejectRequestPayload {
  reason?: string;
}

export interface RejectRequestResponse {
  id: string;
  status: "rejected";
}

/** GET /api/v1/admin/schools — List schools (Super Admin). */
export interface School {
  id: string;
  name: string;
  location: string;
  status: "active" | "inactive";
  adminCount: number;
  createdAt: string;
}

/** POST /api/v1/admin/schools — Create a new school (Super Admin). */
export interface CreateSchoolPayload {
  name: string;
  location: string;
}

export interface CreateSchoolResponse {
  id: string;
  name: string;
  location: string;
  status: "active";
  adminCount: number;
  createdAt: string;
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

/**
 * POST /api/v1/auth/register
 * Real transport goes through `@/api/client`; mock mode lives in `@/lib/mock`.
 */
export async function registerRequest(payload: RegisterPayload): Promise<RegisterResponse> {
  if (USE_MOCK_AUTH) {
    // TODO: Replace with real API - Phase Backend
    return mockRegister(payload);
  }
  return api.post<RegisterResponse>("/auth/register", payload, { skipAuth: true });
}

/** POST /api/v1/auth/invite */
export async function inviteRequest(payload: InvitePayload): Promise<InviteResponse> {
  if (USE_MOCK_AUTH) {
    return mockInvite(payload);
  }
  return api.post<InviteResponse>("/auth/invite", payload, { skipAuth: true });
}

/** GET /api/v1/admin/invitations */
export async function listInvitationsRequest(schoolId?: string): Promise<InvitationItem[]> {
  if (USE_MOCK_AUTH) {
    return mockListInvitations(schoolId);
  }
  const query = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : "";
  return api.get<InvitationItem[]>(`/admin/invitations${query}`);
}

/** POST /api/v1/admin/invitations/:id/revoke */
export async function revokeInvitationRequest(id: string): Promise<RevokeInvitationResponse> {
  if (USE_MOCK_AUTH) {
    return mockRevokeInvitation(id);
  }
  return api.post<RevokeInvitationResponse>(`/admin/invitations/${id}/revoke`, undefined);
}

/** GET /api/v1/admin/approvals */
export async function listApprovalRequestsRequest(schoolId?: string): Promise<ApprovalRequestItem[]> {
  if (USE_MOCK_AUTH) {
    return mockListApprovalRequests(schoolId);
  }
  const query = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : "";
  return api.get<ApprovalRequestItem[]>(`/admin/approvals${query}`);
}

/** POST /api/v1/admin/approvals/:id/approve */
export async function approveRequestRequest(id: string, payload: ApproveRequestPayload): Promise<ApproveRequestResponse> {
  if (USE_MOCK_AUTH) {
    return mockApproveRequest(id, payload);
  }
  return api.post<ApproveRequestResponse>(`/admin/approvals/${id}/approve`, payload);
}

/** POST /api/v1/admin/approvals/:id/reject */
export async function rejectRequestRequest(id: string, payload: RejectRequestPayload): Promise<RejectRequestResponse> {
  if (USE_MOCK_AUTH) {
    return mockRejectRequest(id, payload);
  }
  return api.post<RejectRequestResponse>(`/admin/approvals/${id}/reject`, payload);
}

/** GET /api/v1/admin/schools */
export async function listSchoolsRequest(): Promise<School[]> {
  if (USE_MOCK_AUTH) {
    return mockListSchools();
  }
  return api.get<School[]>("/admin/schools");
}

/** POST /api/v1/admin/schools */
export async function createSchoolRequest(payload: CreateSchoolPayload): Promise<CreateSchoolResponse> {
  if (USE_MOCK_AUTH) {
    return mockCreateSchool(payload);
  }
  return api.post<CreateSchoolResponse>("/admin/schools", payload);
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
