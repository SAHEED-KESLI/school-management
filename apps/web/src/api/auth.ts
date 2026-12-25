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
  inviteUrl?: string;
  emailSent?: boolean;
}

/** GET /api/v1/admin/invitations — List invitations for a school. */
export interface InvitationItem {
  id: string;
  email: string;
  role: string;
  schoolId: string;
  status: "pending" | "accepted" | "expired" | "revoked";
  createdAt: string;
  acceptedAt: string | null;
  acceptedByName?: string | null;
  userId?: string;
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
 * POST /api/v1/auth/login
 */
export async function loginRequest(payload: LoginPayload): Promise<LoginResponse> {
  return api.post<LoginResponse>("/auth/login", payload, { skipAuth: true });
}

/**
 * POST /api/v1/auth/register
 */
export async function registerRequest(payload: RegisterPayload): Promise<RegisterResponse> {
  return api.post<RegisterResponse>("/auth/register", payload, { skipAuth: true });
}

/** POST /api/v1/auth/enroll — Public self-enrollment request. */
export interface EnrollPayload {
  role: "parent" | "student";
  schoolId: string;
  email: string;
}

export interface EnrollResponse {
  id: string;
  status: "pending";
}

export async function enrollRequest(payload: EnrollPayload): Promise<EnrollResponse> {
  return api.post<EnrollResponse>("/auth/enroll", payload, { skipAuth: true });
}

/** GET /api/v1/schools — Public list of active schools (for /enroll). */
export async function listPublicSchoolsRequest(): Promise<School[]> {
  return api.get<School[]>("/schools", { skipAuth: true });
}

/** POST /api/v1/auth/invite — School Admin / Super Admin invites a user to a school. */
export async function inviteRequest(payload: InvitePayload): Promise<InviteResponse> {
  return api.post<InviteResponse>("/auth/invite", payload);
}

/** GET /api/v1/auth/invitations/:token — Public invitation lookup for accept page. */
export interface InvitationPublic {
  email: string;
  role: string;
  schoolId: string;
  schoolName: string;
  expiresAt: string;
}

export async function getInvitationRequest(token: string): Promise<InvitationPublic> {
  return api.get<InvitationPublic>(`/auth/invitations/${encodeURIComponent(token)}`, { skipAuth: true });
}

/** POST /api/v1/auth/invitations/:token/accept — Set up profile and activate invite. */
export interface AcceptInvitationPayload {
  password: string;
  first_name?: string;
  last_name?: string;
  phone?: string;
}

export interface AcceptInvitationResponse {
  accepted: boolean;
  role?: string;
  access: string;
  refresh: string;
  user: unknown;
}

export async function acceptInvitationRequest(
  token: string,
  payload: AcceptInvitationPayload,
): Promise<AcceptInvitationResponse> {
  return api.post<AcceptInvitationResponse>(`/auth/invitations/${encodeURIComponent(token)}/accept`, payload, { skipAuth: true });
}

/** GET /api/v1/admin/invitations */
export async function listInvitationsRequest(schoolId?: string): Promise<InvitationItem[]> {
  const query = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : "";
  return api.get<InvitationItem[]>(`/admin/invitations${query}`);
}

/** POST /api/v1/admin/invitations/:id/revoke */
export async function revokeInvitationRequest(id: string): Promise<RevokeInvitationResponse> {
  return api.post<RevokeInvitationResponse>(`/admin/invitations/${id}/revoke`, undefined);
}

/** GET /api/v1/admin/approvals */
export async function listApprovalRequestsRequest(schoolId?: string): Promise<ApprovalRequestItem[]> {
  const query = schoolId ? `?schoolId=${encodeURIComponent(schoolId)}` : "";
  return api.get<ApprovalRequestItem[]>(`/admin/approvals${query}`);
}

/** POST /api/v1/admin/approvals/:id/approve */
export async function approveRequestRequest(id: string, payload: ApproveRequestPayload): Promise<ApproveRequestResponse> {
  return api.post<ApproveRequestResponse>(`/admin/approvals/${id}/approve`, payload);
}

/** POST /api/v1/admin/approvals/:id/reject */
export async function rejectRequestRequest(id: string, payload: RejectRequestPayload): Promise<RejectRequestResponse> {
  return api.post<RejectRequestResponse>(`/admin/approvals/${id}/reject`, payload);
}

/** DELETE /api/v1/admin/approvals/:id — permanently delete request + its user. */
export async function deleteApprovalRequestRequest(id: string): Promise<{ deleted: boolean; email?: string }> {
  return api.delete<{ deleted: boolean; email?: string }>(`/admin/approvals/${id}`);
}

/** GET /api/v1/admin/schools */
export async function listSchoolsRequest(): Promise<School[]> {
  return api.get<School[]>("/admin/schools");
}

/** POST /api/v1/admin/schools */
export async function createSchoolRequest(payload: CreateSchoolPayload): Promise<CreateSchoolResponse> {
  return api.post<CreateSchoolResponse>("/admin/schools", payload);
}

/** DELETE /api/v1/admin/schools/:id — Deactivate a school. */
export async function deactivateSchoolRequest(id: string): Promise<School> {
  return api.delete<School>(`/admin/schools/${id}`);
}

/** POST /api/v1/auth/forgot-password */
export async function forgotPasswordRequest(email: string): Promise<{ email: string; expiresInMinutes: number }> {
  return api.post<{ email: string; expiresInMinutes: number }>("/auth/forgot-password", { email }, { skipAuth: true });
}

/** POST /api/v1/auth/reset-password */
export async function resetPasswordRequest(payload: ResetPasswordPayload): Promise<{ reset: boolean }> {
  return api.post<{ reset: boolean }>("/auth/reset-password", payload, { skipAuth: true });
}

export interface ForgotPasswordResponse {
  email: string;
  expiresInMinutes: number;
}
