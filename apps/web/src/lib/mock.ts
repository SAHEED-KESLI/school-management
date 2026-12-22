/**
 * Lighthouse Schools — Data layer (real API by default).
 *
 * `mockApi` now delegates every call to the Django backend (@/api/services),
 * so the UI renders REAL data from PostgreSQL instead of in-memory mocks.
 * The in-memory mock auth helpers are retained only for the opt-in
 * `VITE_USE_MOCK_AUTH=true` offline review mode.
 */
import { gradeForScore } from "@/lib/utils";
import * as services from "@/api/services";
import type {
  AuthUser,
  AttendanceStatus,
  DayName,
  Period,
  SubjectResult,
} from "@/types";
import type {
  InviteResponse,
  InvitationItem,
  RevokeInvitationResponse,
  ApprovalRequestItem,
  ApproveRequestPayload,
  ApproveRequestResponse,
  RejectRequestPayload,
  RejectRequestResponse,
  School,
  CreateSchoolPayload,
  CreateSchoolResponse,
} from "@/api/auth";

export type Role = "admin" | "teacher" | "parent" | "student";
export type GradeSheetStatus = "Draft" | "Submitted" | "Published" | "Locked";

/* -------------------------------------------------------------------------- */
/* Constants (kept for UI component consumption)                             */
/* -------------------------------------------------------------------------- */

export const STUDENT_CLASSES = ["JSS 2A", "JSS 1A", "SS1A"] as const;
export type StudentClass = (typeof STUDENT_CLASSES)[number];

export const SUBJECT_OPTIONS = [
  "Mathematics",
  "English Language",
  "Basic Science",
] as const;

export const TERMS = ["Term 1", "Term 2", "Term 3"] as const;
export type TermName = (typeof TERMS)[number];

export const DAYS: DayName[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];

export const PERIODS: Period[] = [
  { index: 1, label: "Period 1", time: "08:00 – 08:40" },
  { index: 2, label: "Period 2", time: "09:00 – 09:40" },
  { index: 3, label: "Period 3", time: "10:00 – 10:40" },
  { index: 4, label: "Period 4", time: "11:00 – 11:40" },
  { index: 5, label: "Period 5", time: "12:00 – 12:40" },
  { index: 6, label: "Period 6", time: "13:00 – 13:40" },
  { index: 7, label: "Period 7", time: "14:00 – 14:40" },
  { index: 8, label: "Period 8", time: "15:00 – 15:40" },
];

export const TERM_OPTIONS = ["Term 1 (2025/26)", "Term 2 (2025/26)"] as const;

export const GRADE_SCALE_NOTE = "A 70–100 · B 60–69 · C 50–59 · D 40–49 · E 30–39 · F 0–29";

/* -------------------------------------------------------------------------- */
/* Input / output interfaces                                                  */
/* -------------------------------------------------------------------------- */

export interface EnrollStudentInput {
  firstName: string;
  lastName: string;
  gender: "Female" | "Male";
  className: string;
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  medicalNotes: string;
  feePlan: string;
}

export interface AddTeacherInput {
  fullName: string;
  email: string;
  salary: number;
  primarySubject: string;
  assignedClass: string | null;
}

export interface CreateClassInput {
  name: string;
  level: "Primary" | "Junior" | "Senior";
  classTeacherId: string;
}

export interface AssignTeacherInput {
  className: string;
  subject: string;
  teacherId: string;
  makeClassTeacher: boolean;
}

export interface GenerateInvoicesInput {
  className: string;
  term: "Term 2" | "Term 3";
  feeItemId: string;
  dueDate: string;
}

export interface AttendanceRosterRow {
  studentId: string;
  fullName: string;
  admissionNo: string;
  status: AttendanceStatus;
}

export interface GradeSheetRow {
  studentId: string;
  fullName: string;
  admissionNo: string;
  ca1: number;
  ca2: number;
  exam: number;
}

export interface TeacherMessage {
  id: string;
  className: string;
  title: string;
  body: string;
  recipients: number;
  sentAt: string;
}

/* -------------------------------------------------------------------------- */
/* Real API — `mockApi` now delegates to the Django backend                   */
/* -------------------------------------------------------------------------- */

export const mockApi = {
  /* ---- School overview ---- */
  getSchoolOverview: services.getSchoolOverview,

  /* ---- Students ---- */
  listStudents: services.listStudents,
  enrollStudent: services.enrollStudent,
  updateStudent: services.updateStudent,
  setStudentActive: services.setStudentActive,

  /* ---- Teachers ---- */
  listTeachers: services.listTeachers,
  getTeacherSalary: services.getTeacherSalary,
  addTeacher: services.addTeacher,

  /* ---- Classes ---- */
  listClasses: services.listClasses,
  createClass: services.createClass,
  assignTeacher: services.assignTeacher,

  /* ---- Subjects ---- */
  listSubjects: services.listSubjects,

  /* ---- Fees ---- */
  getFees: services.getFees,
  generateInvoices: services.generateInvoices,
  sendPaymentReminder: services.sendPaymentReminder,

  /* ---- Results & timetable ---- */
  listResultSubmissions: services.listResultSubmissions,
  approveSubmission: services.approveSubmission,
  publishAndLockResults: services.publishAndLockResults,
  getTimetable: services.getTimetable,
  saveTimetable: services.saveTimetable,

  /* ---- Announcements ---- */
  listAnnouncements: services.listAnnouncements,
  publishAnnouncement: services.publishAnnouncement,

  /* ---- Notifications ---- */
  getNotifications: services.getNotifications,
  markAllNotificationsRead: services.markAllNotificationsRead,
  markNotificationRead: services.markNotificationRead,

  /* ---- Teacher: dashboard / attendance / grades / schedule ---- */
  getTeacherDashboard: services.getTeacherDashboard,
  getOwnSalary: services.getOwnSalary,
  listAttendance: services.listAttendance,
  submitAttendance: services.submitAttendance,
  getGradeSheet: services.getGradeSheet,
  saveGradeSheet: services.saveGradeSheet,
  listTeacherMessages: services.listTeacherMessages,
  sendTeacherMessage: services.sendTeacherMessage,
  getTeacherSchedule: services.getTeacherSchedule,

  /* ---- Parent portal ---- */
  getParentChildren: services.getParentChildren,
  getParentChild: services.getParentChild,
  getParentPaymentHistory: services.getParentPaymentHistory,
  recordPaystackPayment: services.recordPaystackPayment,

  /* ---- Student portal ---- */
  getStudentPortal: services.getStudentPortal,
  getClassTimetable: services.getClassTimetable,
};

export type MockApi = typeof mockApi;

/* -------------------------------------------------------------------------- */
/* Opt-in mock auth helpers (offline review only)                            */
/* -------------------------------------------------------------------------- */

const MOCK_PASSWORD = "password123";
function delay(ms = 260): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function mockLogin(
  email: string,
  password: string,
): Promise<{ access: string; refresh: string; user: AuthUser }> {
  await delay(650);
  if (password !== MOCK_PASSWORD) {
    throw new Error("Incorrect email or password. Check your credentials and try again.");
  }
  const local = email.trim().toLowerCase().split("@")[0] ?? "";
  let role: AuthUser["role"] = "admin";
  if (local.includes("teacher")) role = "teacher";
  else if (local.includes("parent")) role = "parent";
  else if (local.includes("student")) role = "student";
  return {
    access: `mock-access-${role}-${Date.now()}`,
    refresh: `mock-refresh-${role}-${Date.now()}`,
    user: {
      id: `u-${role}`,
      name: local,
      email: email.trim().toLowerCase(),
      role,
      roleLabel: role.charAt(0).toUpperCase() + role.slice(1),
      initials: local.slice(0, 2).toUpperCase(),
      subtitle: `${role.charAt(0).toUpperCase() + role.slice(1)} account`,
      status: "active",
    },
  };
}

export async function mockRequestPasswordReset(email: string): Promise<{
  email: string;
  expiresInMinutes: number;
}> {
  await delay(600);
  return { email: email.trim().toLowerCase(), expiresInMinutes: 10 };
}

export async function mockResetPassword(payload: {
  email: string;
  otp: string;
  password: string;
}): Promise<{ reset: boolean }> {
  await delay(650);
  if (!/^\d{6}$/.test(payload.otp)) {
    throw new Error("Enter the 6-digit verification code sent to your email.");
  }
  if (payload.password.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }
  return { reset: true };
}

export async function mockRegister(payload: {
  fullName: string;
  email: string;
  password: string;
  role: "parent" | "student";
}): Promise<{ access: string; refresh: string; user: any }> {
  await delay(650);
  return {
    access: `mock-access-${payload.role}-${Date.now()}`,
    refresh: `mock-refresh-${payload.role}-${Date.now()}`,
    user: {
      id: `u-${payload.role}-${Date.now()}`,
      name: payload.fullName.trim(),
      email: payload.email.trim().toLowerCase(),
      role: payload.role,
      roleLabel: payload.role.charAt(0).toUpperCase() + payload.role.slice(1),
      initials: payload.fullName.trim().slice(0, 2).toUpperCase(),
      subtitle: `${payload.role.charAt(0).toUpperCase() + payload.role.slice(1)} account`,
      status: "pending",
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Mock: Invitations                                                          */
/* -------------------------------------------------------------------------- */

export async function mockInvite(payload: {
  email: string;
  role: "teacher" | "parent" | "student";
  schoolId: string;
}): Promise<InviteResponse> {
  await delay(650);
  const token = `inv-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return {
    id: `inv-${Date.now()}`,
    email: payload.email.trim().toLowerCase(),
    role: payload.role,
    schoolId: payload.schoolId,
    status: "pending",
    token,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
  };
}

export async function mockListInvitations(schoolId?: string): Promise<InvitationItem[]> {
  await delay(400);
  const now = Date.now();
  const items: InvitationItem[] = [
    {
      id: "inv-001",
      email: "adebayo.teacher@lighthouse.ng",
      role: "teacher",
      schoolId: schoolId || "sch-1",
      status: "pending",
      createdAt: new Date(now - 2 * 86400000).toISOString(),
      acceptedAt: null,
    },
    {
      id: "inv-002",
      email: "folake.parent@lighthouse.ng",
      role: "parent",
      schoolId: schoolId || "sch-1",
      status: "accepted",
      createdAt: new Date(now - 5 * 86400000).toISOString(),
      acceptedAt: new Date(now - 4 * 86400000).toISOString(),
    },
  ];
  return schoolId ? items.filter((i) => i.schoolId === schoolId) : items;
}

export async function mockRevokeInvitation(_id: string): Promise<RevokeInvitationResponse> {
  await delay(400);
  return { revoked: true };
}

/* -------------------------------------------------------------------------- */
/* Mock: Approvals                                                            */
/* -------------------------------------------------------------------------- */

export async function mockListApprovalRequests(schoolId?: string): Promise<ApprovalRequestItem[]> {
  await delay(400);
  const items: ApprovalRequestItem[] = [
    {
      id: "apr-001",
      fullName: "Chidi Nwosu",
      email: "chidi.parent@lighthouse.ng",
      role: "parent",
      schoolId: schoolId || "sch-1",
      schoolName: "Lighthouse Schools — Victoria Island",
      status: "pending",
      requestedAt: new Date(Date.now() - 86400000).toISOString(),
    },
    {
      id: "apr-002",
      fullName: "Zainab Student",
      email: "zainab.student@lighthouse.ng",
      role: "student",
      schoolId: schoolId || "sch-1",
      schoolName: "Lighthouse Schools — Victoria Island",
      status: "pending",
      requestedAt: new Date(Date.now() - 2 * 86400000).toISOString(),
    },
  ];
  return schoolId ? items.filter((i) => i.schoolId === schoolId) : items;
}

export async function mockApproveRequest(
  id: string,
  _payload: ApproveRequestPayload,
): Promise<ApproveRequestResponse> {
  await delay(650);
  return { id, status: "active" };
}

export async function mockRejectRequest(
  id: string,
  _payload: RejectRequestPayload,
): Promise<RejectRequestResponse> {
  await delay(650);
  return { id, status: "rejected" };
}

/* -------------------------------------------------------------------------- */
/* Mock: Schools                                                              */
/* -------------------------------------------------------------------------- */

export async function mockListSchools(): Promise<School[]> {
  await delay(400);
  return [
    {
      id: "sch-1",
      name: "Lighthouse Schools — Victoria Island",
      location: "Victoria Island, Lagos",
      status: "active",
      adminCount: 2,
      createdAt: new Date(Date.now() - 30 * 86400000).toISOString(),
    },
    {
      id: "sch-2",
      name: "Lighthouse Schools — Ikeja",
      location: "Ikeja, Lagos",
      status: "active",
      adminCount: 1,
      createdAt: new Date(Date.now() - 15 * 86400000).toISOString(),
    },
  ];
}

export async function mockCreateSchool(payload: CreateSchoolPayload): Promise<CreateSchoolResponse> {
  await delay(650);
  return {
    id: `sch-${Date.now()}`,
    name: payload.name.trim(),
    location: payload.location.trim(),
    status: "active",
    adminCount: 0,
    createdAt: new Date().toISOString(),
  };
}

/* -------------------------------------------------------------------------- */
/* Re-exports                                                                 */
/* -------------------------------------------------------------------------- */

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export { clone, gradeForScore };
export type { SubjectResult };
