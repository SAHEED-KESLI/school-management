/**
 * Lighthouse Schools — Data layer.
 *
 * `mockApi` delegates every call to the Django backend (@/api/services), so the
 * UI renders REAL data from PostgreSQL. There is no in-memory mock/demo data;
 * accounts are created by the admin (invitations, approvals and enrollment).
 */
import { gradeForScore } from "@/lib/utils";
import * as services from "@/api/services";
import type {
  AttendanceStatus,
  DayName,
  Period,
  SubjectResult,
} from "@/types";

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
/* Real API — `mockApi` delegates to the Django backend                       */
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
/* Re-exports                                                                 */
/* -------------------------------------------------------------------------- */

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

export { clone, gradeForScore };
export type { SubjectResult };
