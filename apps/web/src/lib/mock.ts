/**
 * Lighthouse Schools — Mock data layer.
 * // TODO: Replace with real API - Phase Backend
 *
 * Every value here mirrors the Stitch reference screens so the frontend can be
 * reviewed end-to-end without a backend. All writes are in-memory only and are
 * reset on page reload. When the Django API is ready, swap `mockApi` calls in
 * pages for `@/api/client` calls — keep the same TypeScript shapes.
 */
import { clamp, gradeForScore } from "./utils";
import type {
  Announcement,
  AppNotification,
  AttendanceStatus,
  AuthUser,
  ClassRoom,
  ClassSubmission,
  DayName,
  FeeItem,
  FeeStatus,
  GradeSheetStatus,
  Invoice,
  ParentChild,
  ParentPaymentHistoryItem,
  Payment,
  PaymentChannel,
  Period,
  SchoolOverview,
  Student,
  StudentPortalData,
  SubjectResult,
  Teacher,
  TimetableSlot,
} from "@/types";

// // TODO: Replace with real API - Phase Backend
export const STUDENT_CLASSES = ["JSS 2A", "SS 1B", "Primary 5A"] as const;
export type StudentClass = (typeof STUDENT_CLASSES)[number];

// // TODO: Replace with real API - Phase Backend
export const SUBJECT_OPTIONS = [
  "Mathematics",
  "English Language",
  "Basic Science",
  "Physics",
  "Chemistry",
] as const;

// // TODO: Replace with real API - Phase Backend
export const TERMS = ["Term 1", "Term 2", "Term 3"] as const;
export type TermName = (typeof TERMS)[number];

// // TODO: Replace with real API - Phase Backend
export const DAYS: DayName[] = ["Mon", "Tue", "Wed", "Thu", "Fri"];

// // TODO: Replace with real API - Phase Backend
export const PERIODS: Period[] = [
  { index: 1, label: "Period 1", time: "08:00 – 08:45" },
  { index: 2, label: "Period 2", time: "09:00 – 09:45" },
  { index: 3, label: "Period 3", time: "10:00 – 10:45" },
  { index: 4, label: "Period 4", time: "11:00 – 11:45" },
];

// // TODO: Replace with real API - Phase Backend
export const TERM_OPTIONS = ["Term 1 (2026/27)", "Term 2 (2026/27)"] as const;

// // TODO: Replace with real API - Phase Backend
export const GRADE_SCALE_NOTE = "A 70–100 · B 60–69 · C 50–59 · D 40–49 · E 30–39 · F 0–29";

const MOCK_PASSWORD = "password123";

function delay(ms = 260): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/* -------------------------------------------------------------------------- */
/* Auth                                                                       */
/* -------------------------------------------------------------------------- */

// // TODO: Replace with real API - Phase Backend
const roleProfiles: Record<AuthUser["role"], Omit<AuthUser, "email">> = {
  admin: {
    id: "u-admin",
    name: "Mrs. Olufemi",
    role: "admin",
    roleLabel: "Admin",
    initials: "OA",
    subtitle: "School Admin",
  },
  teacher: {
    id: "u-teacher-okafor",
    name: "Mrs. Ngozi Okafor",
    role: "teacher",
    roleLabel: "Teacher",
    initials: "NO",
    subtitle: "Class Teacher • JSS 2A",
    teacherId: "t-okafor",
  },
  parent: {
    id: "u-parent-balogun",
    name: "Mr. Tunde Balogun",
    role: "parent",
    roleLabel: "Parent",
    initials: "TB",
    subtitle: "Parent • 2 children",
    childIds: ["s-folake", "s-ayomide"],
  },
  student: {
    id: "u-student-chinedu",
    name: "Chinedu Okafor",
    role: "student",
    roleLabel: "Student",
    initials: "CO",
    subtitle: "Student • JSS 2A",
    studentId: "s-chinedu",
  },
};

// // TODO: Replace with real API - Phase Backend
export async function mockLogin(
  email: string,
  password: string,
): Promise<{ access: string; refresh: string; user: AuthUser }> {
  await delay(650);
  if (password !== MOCK_PASSWORD) {
    throw new Error("Incorrect email or password. Check your credentials and try again, or reset your password below.");
  }
  const normalized = email.trim().toLowerCase();
  const local = normalized.split("@")[0] ?? "";
  let role: AuthUser["role"] = "admin";
  if (local.startsWith("teacher")) role = "teacher";
  else if (local.startsWith("parent")) role = "parent";
  else if (local.startsWith("student")) role = "student";
  else if (local.startsWith("admin")) role = "admin";
  else if (local.includes("teacher")) role = "teacher";
  else if (local.includes("parent")) role = "parent";
  else if (local.includes("student")) role = "student";
  const base = roleProfiles[role];
  return {
    access: `mock-access-${role}-${Date.now()}`,
    refresh: `mock-refresh-${role}-${Date.now()}`,
    user: { ...base, email: normalized },
  };
}

// // TODO: Replace with real API - Phase Backend
export async function mockRequestPasswordReset(email: string): Promise<{ email: string; expiresInMinutes: number }> {
  await delay(600);
  return { email: email.trim().toLowerCase(), expiresInMinutes: 10 };
}

// // TODO: Replace with real API - Phase Backend
export async function mockResetPassword(payload: { email: string; otp: string; password: string }): Promise<{ reset: boolean }> {
  await delay(650);
  if (!/^\d{6}$/.test(payload.otp)) {
    throw new Error("Enter the 6-digit verification code sent to your email.");
  }
  if (payload.password.length < 8) {
    throw new Error("Password must be at least 8 characters long.");
  }
  return { reset: true };
}

/* -------------------------------------------------------------------------- */
/* Students (10 sample records)                                               */
/* -------------------------------------------------------------------------- */

// // TODO: Replace with real API - Phase Backend
const studentsStore: Student[] = [
  {
    id: "s-folake",
    admissionNo: "LHS/2025/0218",
    firstName: "Folake",
    lastName: "Balogun",
    className: "JSS 2A",
    gender: "Female",
    parentName: "Mr. Tunde Balogun",
    parentPhone: "0803 111 2222",
    parentEmail: "tunde.balogun@parent.ng",
    feeStatus: "Pending",
    feeBalance: 125000,
    feePlan: "Day Student — Term 1 Tuition",
    medicalNotes: "",
    active: true,
    attendanceRate: 96.2,
    presentDays: 51,
    absentDays: 0,
    lateDays: 2,
    averageScore: 84.5,
    classPosition: 4,
  },
  {
    id: "s-zainab",
    admissionNo: "LHS/2025/0142",
    firstName: "Zainab",
    lastName: "Bello",
    className: "JSS 2A",
    gender: "Female",
    parentName: "Mrs. Aisha Bello",
    parentPhone: "0803 456 7788",
    parentEmail: "aisha.bello@parent.ng",
    feeStatus: "Paid",
    feeBalance: 0,
    feePlan: "Day Student — Term 1 Tuition",
    medicalNotes: "Mild dust allergy",
    active: true,
    attendanceRate: 98.1,
    presentDays: 52,
    absentDays: 0,
    lateDays: 1,
    averageScore: 91,
    classPosition: 1,
  },
  {
    id: "s-chinedu",
    admissionNo: "LHS/2025/0189",
    firstName: "Chinedu",
    lastName: "Okafor",
    className: "JSS 2A",
    gender: "Male",
    parentName: "Mr. Emeka Okafor",
    parentPhone: "0806 222 3344",
    parentEmail: "emeka.okafor@parent.ng",
    feeStatus: "Paid",
    feeBalance: 0,
    feePlan: "Day Student + School Bus",
    medicalNotes: "",
    active: true,
    attendanceRate: 98.1,
    presentDays: 52,
    absentDays: 0,
    lateDays: 1,
    averageScore: 82,
    classPosition: 3,
  },
  {
    id: "s-ifeanyi",
    admissionNo: "LHS/2025/0231",
    firstName: "Ifeanyi",
    lastName: "Eze",
    className: "JSS 2A",
    gender: "Male",
    parentName: "Mrs. Chioma Eze",
    parentPhone: "0805 777 8899",
    parentEmail: "chioma.eze@parent.ng",
    feeStatus: "Paid",
    feeBalance: 0,
    feePlan: "Day Student — Term 1 Tuition",
    medicalNotes: "",
    active: true,
    attendanceRate: 94.2,
    presentDays: 49,
    absentDays: 1,
    lateDays: 2,
    averageScore: 79.5,
    classPosition: 5,
  },
  {
    id: "s-damilola",
    admissionNo: "LHS/2026/0012",
    firstName: "Damilola",
    lastName: "Ogunleye",
    className: "JSS 2A",
    gender: "Female",
    parentName: "Mrs. Funke Ogunleye",
    parentPhone: "0803 000 0000",
    parentEmail: "funke.ogunleye@parent.ng",
    feeStatus: "Pending",
    feeBalance: 125000,
    feePlan: "Day Student — Term 1 Tuition",
    medicalNotes: "Peanut allergy",
    active: true,
    attendanceRate: 97.4,
    presentDays: 38,
    absentDays: 0,
    lateDays: 1,
    averageScore: 78,
    classPosition: 6,
  },
  {
    id: "s-aisha",
    admissionNo: "LHS/2024/0107",
    firstName: "Aisha",
    lastName: "Mohammed",
    className: "SS 1B",
    gender: "Female",
    parentName: "Alhaji Musa Mohammed",
    parentPhone: "0803 555 1122",
    parentEmail: "musa.mohammed@parent.ng",
    feeStatus: "Partial",
    feeBalance: 60000,
    feePlan: "Day Student — Term 1 Tuition",
    medicalNotes: "",
    active: true,
    attendanceRate: 96.8,
    presentDays: 51,
    absentDays: 2,
    lateDays: 1,
    averageScore: 80.5,
    classPosition: 8,
  },
  {
    id: "s-tobiloba",
    admissionNo: "LHS/2024/0118",
    firstName: "Tobiloba",
    lastName: "Adewale",
    className: "SS 1B",
    gender: "Male",
    parentName: "Mrs. Kemi Adewale",
    parentPhone: "0807 333 2211",
    parentEmail: "kemi.adewale@parent.ng",
    feeStatus: "Paid",
    feeBalance: 0,
    feePlan: "Day Student — Term 1 Tuition",
    medicalNotes: "",
    active: true,
    attendanceRate: 95.8,
    presentDays: 50,
    absentDays: 1,
    lateDays: 1,
    averageScore: 76,
    classPosition: 7,
  },
  {
    id: "s-simisola",
    admissionNo: "LHS/2024/0125",
    firstName: "Simisola",
    lastName: "Ojo",
    className: "SS 1B",
    gender: "Female",
    parentName: "Mr. Segun Ojo",
    parentPhone: "0809 444 5566",
    parentEmail: "segun.ojo@parent.ng",
    feeStatus: "Pending",
    feeBalance: 145000,
    feePlan: "Day Student — Term 1 Tuition",
    medicalNotes: "",
    active: true,
    attendanceRate: 92.3,
    presentDays: 48,
    absentDays: 2,
    lateDays: 2,
    averageScore: 73.5,
    classPosition: 9,
  },
  {
    id: "s-toluwase",
    admissionNo: "LHS/2025/0301",
    firstName: "Toluwase",
    lastName: "Adeyemi",
    className: "Primary 5A",
    gender: "Male",
    parentName: "Mr. Kunle Adeyemi",
    parentPhone: "0802 888 9900",
    parentEmail: "kunle.adeyemi@parent.ng",
    feeStatus: "Overdue",
    feeBalance: 110000,
    feePlan: "Day Student — Term 1 Tuition",
    medicalNotes: "",
    active: true,
    attendanceRate: 89.5,
    presentDays: 47,
    absentDays: 3,
    lateDays: 2,
    averageScore: 71,
    classPosition: 12,
  },
  {
    id: "s-ayomide",
    admissionNo: "LHS/2025/0277",
    firstName: "Ayomide",
    lastName: "Balogun",
    className: "Primary 5A",
    gender: "Male",
    parentName: "Mr. Tunde Balogun",
    parentPhone: "0803 111 2222",
    parentEmail: "tunde.balogun@parent.ng",
    feeStatus: "Paid",
    feeBalance: 0,
    feePlan: "Day Student + School Bus",
    medicalNotes: "",
    active: true,
    attendanceRate: 98.1,
    presentDays: 53,
    absentDays: 0,
    lateDays: 2,
    averageScore: 88,
    classPosition: 2,
  },
];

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

/* -------------------------------------------------------------------------- */
/* Teachers & private salaries (salary never returned in teacher lists)      */
/* -------------------------------------------------------------------------- */

// // TODO: Replace with real API - Phase Backend
const teachersStore: Teacher[] = [
  {
    id: "t-okafor",
    name: "Mrs. Ngozi Okafor",
    initials: "NO",
    email: "ngozi.okafor@lighthouse.ng",
    primarySubject: "Mathematics",
    subjects: ["Mathematics", "Basic Science"],
    classTeacherOf: "JSS 2A",
    status: "Active",
    yearsAtSchool: 8,
  },
  {
    id: "t-musa",
    name: "Mr. Ibrahim Musa",
    initials: "IM",
    email: "ibrahim.musa@lighthouse.ng",
    primarySubject: "Physics",
    subjects: ["Physics", "Mathematics"],
    classTeacherOf: "SS 1B",
    status: "Active",
    yearsAtSchool: 6,
  },
  {
    id: "t-adewale",
    name: "Ms. Folashade Adewale",
    initials: "FA",
    email: "folashade.adewale@lighthouse.ng",
    primarySubject: "English Language",
    subjects: ["English Language"],
    classTeacherOf: null,
    status: "Active",
    yearsAtSchool: 5,
  },
  {
    id: "t-uche",
    name: "Mr. Babatunde Uche",
    initials: "BU",
    email: "babatunde.uche@lighthouse.ng",
    primarySubject: "Chemistry",
    subjects: ["Chemistry", "Basic Science"],
    classTeacherOf: null,
    status: "Active",
    yearsAtSchool: 4,
  },
  {
    id: "t-onyeka",
    name: "Mrs. Grace Onyeka",
    initials: "GO",
    email: "grace.onyeka@lighthouse.ng",
    primarySubject: "Mathematics",
    subjects: ["Mathematics", "Basic Science", "English Language"],
    classTeacherOf: "Primary 5A",
    status: "Active",
    yearsAtSchool: 9,
  },
];

/**
 * Private salary ledger — admin-only + own-teacher-only.
 * Never merged into `Teacher` / teacher list responses.
 */
// // TODO: Replace with real API - Phase Backend
const privateSalaries: Record<string, number> = {
  "t-okafor": 480000,
  "t-musa": 450000,
  "t-adewale": 420000,
  "t-uche": 430000,
  "t-onyeka": 400000,
};

export interface AddTeacherInput {
  fullName: string;
  email: string;
  salary: number;
  primarySubject: string;
  assignedClass: string | null;
}

/* -------------------------------------------------------------------------- */
/* Classes                                                                    */
/* -------------------------------------------------------------------------- */

// // TODO: Replace with real API - Phase Backend
const classesStore: ClassRoom[] = [
  {
    id: "c-jss2a",
    name: "JSS 2A",
    level: "Junior",
    studentCount: 38,
    classTeacherId: "t-okafor",
    subjects: [
      { subject: "Mathematics", teacherId: "t-okafor" },
      { subject: "English Language", teacherId: "t-adewale" },
      { subject: "Basic Science", teacherId: "t-okafor" },
    ],
  },
  {
    id: "c-ss1b",
    name: "SS 1B",
    level: "Senior",
    studentCount: 34,
    classTeacherId: "t-musa",
    subjects: [
      { subject: "Physics", teacherId: "t-musa" },
      { subject: "Chemistry", teacherId: "t-uche" },
      { subject: "English Language", teacherId: "t-adewale" },
    ],
  },
  {
    id: "c-pry5a",
    name: "Primary 5A",
    level: "Primary",
    studentCount: 32,
    classTeacherId: "t-onyeka",
    subjects: [
      { subject: "Mathematics", teacherId: "t-onyeka" },
      { subject: "English Language", teacherId: "t-adewale" },
      { subject: "Basic Science", teacherId: "t-onyeka" },
    ],
  },
];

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

/* -------------------------------------------------------------------------- */
/* Fees                                                                       */
/* -------------------------------------------------------------------------- */

// // TODO: Replace with real API - Phase Backend
const feeItemsStore: FeeItem[] = [
  { id: "fee-pry", level: "Primary 1 – 6", amount: 110000, description: "Tuition + Books + ICT" },
  { id: "fee-jss", level: "JSS 1 – 3", amount: 125000, description: "Tuition + Lab + Exam" },
  { id: "fee-sss", level: "SS 1 – 3", amount: 145000, description: "Tuition + Science Lab + WAEC Prep" },
];

// // TODO: Replace with real API - Phase Backend
const invoicesStore: Invoice[] = [
  {
    id: "INV-2026-0842",
    studentId: "s-folake",
    studentName: "Folake Balogun",
    className: "JSS 2A",
    term: "Term 1",
    session: "2026/2027",
    amount: 125000,
    status: "Pending",
    dueDate: "2027-01-15",
    issuedDate: "2026-12-01",
  },
  {
    id: "INV-2026-0841",
    studentId: "s-zainab",
    studentName: "Zainab Bello",
    className: "JSS 2A",
    term: "Term 1",
    session: "2026/2027",
    amount: 125000,
    status: "Paid",
    dueDate: "2027-01-15",
    issuedDate: "2026-12-01",
  },
  {
    id: "INV-2026-0843",
    studentId: "s-chinedu",
    studentName: "Chinedu Okafor",
    className: "JSS 2A",
    term: "Term 1",
    session: "2026/2027",
    amount: 125000,
    status: "Paid",
    dueDate: "2027-01-15",
    issuedDate: "2026-12-01",
  },
  {
    id: "INV-2026-0844",
    studentId: "s-ifeanyi",
    studentName: "Ifeanyi Eze",
    className: "JSS 2A",
    term: "Term 1",
    session: "2026/2027",
    amount: 125000,
    status: "Paid",
    dueDate: "2027-01-15",
    issuedDate: "2026-12-01",
  },
  {
    id: "INV-2026-0845",
    studentId: "s-damilola",
    studentName: "Damilola Ogunleye",
    className: "JSS 2A",
    term: "Term 1",
    session: "2026/2027",
    amount: 125000,
    status: "Pending",
    dueDate: "2027-01-15",
    issuedDate: "2026-12-01",
  },
  {
    id: "INV-2026-0831",
    studentId: "s-aisha",
    studentName: "Aisha Mohammed",
    className: "SS 1B",
    term: "Term 1",
    session: "2026/2027",
    amount: 145000,
    status: "Partial",
    dueDate: "2027-01-15",
    issuedDate: "2026-12-01",
  },
  {
    id: "INV-2026-0832",
    studentId: "s-tobiloba",
    studentName: "Tobiloba Adewale",
    className: "SS 1B",
    term: "Term 1",
    session: "2026/2027",
    amount: 145000,
    status: "Paid",
    dueDate: "2027-01-15",
    issuedDate: "2026-12-01",
  },
  {
    id: "INV-2026-0833",
    studentId: "s-simisola",
    studentName: "Simisola Ojo",
    className: "SS 1B",
    term: "Term 1",
    session: "2026/2027",
    amount: 145000,
    status: "Pending",
    dueDate: "2027-01-15",
    issuedDate: "2026-12-01",
  },
  {
    id: "INV-409",
    studentId: "s-toluwase",
    studentName: "Toluwase Adeyemi",
    className: "Primary 5A",
    term: "Term 1",
    session: "2026/2027",
    amount: 110000,
    status: "Overdue",
    dueDate: "2026-11-15",
    issuedDate: "2026-10-01",
  },
  {
    id: "INV-2026-0852",
    studentId: "s-ayomide",
    studentName: "Ayomide Balogun",
    className: "Primary 5A",
    term: "Term 1",
    session: "2026/2027",
    amount: 110000,
    status: "Paid",
    dueDate: "2027-01-15",
    issuedDate: "2026-12-01",
  },
];

// // TODO: Replace with real API - Phase Backend
const paymentsStore: Payment[] = [
  {
    id: "p-1",
    reference: "PSK-LHS-994821",
    invoiceId: "INV-2026-0841",
    studentId: "s-zainab",
    studentName: "Zainab Bello",
    className: "JSS 2A",
    amount: 125000,
    channel: "Paystack Card",
    status: "Paid",
    date: "2026-12-18T10:02:00.000Z",
    verified: true,
  },
  {
    id: "p-2",
    reference: "PSK-LHS-994790",
    invoiceId: "INV-2026-0831",
    studentId: "s-aisha",
    studentName: "Aisha Mohammed",
    className: "SS 1B",
    amount: 85000,
    channel: "Paystack Transfer",
    status: "Partial",
    date: "2026-12-17T13:45:00.000Z",
    verified: true,
  },
  {
    id: "p-3",
    reference: "PSK-LHS-994765",
    invoiceId: "INV-2026-0843",
    studentId: "s-chinedu",
    studentName: "Chinedu Okafor",
    className: "JSS 2A",
    amount: 125000,
    channel: "Paystack Transfer",
    status: "Paid",
    date: "2026-12-16T09:20:00.000Z",
    verified: true,
  },
  {
    id: "p-4",
    reference: "PSK-LHS-993210",
    invoiceId: "INV-2026-0852",
    studentId: "s-ayomide",
    studentName: "Ayomide Balogun",
    className: "Primary 5A",
    amount: 110000,
    channel: "Paystack Card",
    status: "Paid",
    date: "2026-12-02T08:15:00.000Z",
    verified: true,
  },
  {
    id: "p-5",
    reference: "PSK-LHS-992874",
    invoiceId: "INV-2026-0844",
    studentId: "s-ifeanyi",
    studentName: "Ifeanyi Eze",
    className: "JSS 2A",
    amount: 125000,
    channel: "Bank Transfer",
    status: "Paid",
    date: "2026-12-08T11:05:00.000Z",
    verified: true,
  },
  {
    id: "p-6",
    reference: "PSK-LHS-992133",
    invoiceId: "INV-2026-0832",
    studentId: "s-tobiloba",
    studentName: "Tobiloba Adewale",
    className: "SS 1B",
    amount: 145000,
    channel: "Paystack Card",
    status: "Paid",
    date: "2026-12-05T15:30:00.000Z",
    verified: true,
  },
];

// // TODO: Replace with real API - Phase Backend
const parentPaymentHistoryStore: Record<string, ParentPaymentHistoryItem[]> = {
  "s-folake": [
    {
      id: "ph-1",
      label: "3rd Term Tuition (2025/2026)",
      date: "2026-04-14",
      channel: "Paystack Card",
      amount: 120000,
      status: "Paid",
      reference: "PSK-LHS-881204",
    },
    {
      id: "ph-2",
      label: "School Bus Fee (Term 3)",
      date: "2026-04-18",
      channel: "Bank Transfer",
      amount: 45000,
      status: "Paid",
      reference: "LHS-BT-882019",
    },
  ],
  "s-ayomide": [
    {
      id: "ph-3",
      label: "3rd Term Tuition (2025/2026)",
      date: "2026-04-14",
      channel: "Paystack Card",
      amount: 105000,
      status: "Paid",
      reference: "PSK-LHS-881199",
    },
  ],
};

export interface GenerateInvoicesInput {
  className: string;
  term: "Term 2" | "Term 3";
  feeItemId: string;
  dueDate: string;
}

/* -------------------------------------------------------------------------- */
/* Results, timetable, announcements, notifications                           */
/* -------------------------------------------------------------------------- */

// // TODO: Replace with real API - Phase Backend
const submissionsStore: ClassSubmission[] = [
  {
    className: "JSS 2A",
    studentCount: 38,
    submittedCount: 9,
    totalSubjects: 9,
    submittedBy: "Mrs. Ngozi Okafor & team",
    approved: true,
  },
  {
    className: "SS 1B",
    studentCount: 34,
    submittedCount: 8,
    totalSubjects: 9,
    submittedBy: "Mr. Ibrahim Musa & team",
    awaitingSubject: "Chemistry",
    approved: false,
  },
  {
    className: "Primary 5A",
    studentCount: 32,
    submittedCount: 9,
    totalSubjects: 9,
    submittedBy: "Mrs. Grace Onyeka & team",
    approved: true,
  },
];

let resultsLocked = false;

// // TODO: Replace with real API - Phase Backend
function makeSlot(
  id: string,
  className: string,
  day: DayName,
  period: number,
  subject: string,
  teacherId: string,
): TimetableSlot {
  return { id, className, day, period, subject, teacherId };
}

// // TODO: Replace with real API - Phase Backend
let timetableStore: TimetableSlot[] = [
  makeSlot("slot-1", "JSS 2A", "Mon", 1, "Mathematics", "t-okafor"),
  makeSlot("slot-2", "JSS 2A", "Mon", 2, "Basic Science", "t-okafor"),
  makeSlot("slot-3", "JSS 2A", "Tue", 1, "English Language", "t-adewale"),
  makeSlot("slot-4", "JSS 2A", "Tue", 3, "Basic Science", "t-okafor"),
  makeSlot("slot-5", "JSS 2A", "Wed", 2, "Mathematics", "t-okafor"),
  makeSlot("slot-6", "JSS 2A", "Thu", 1, "English Language", "t-adewale"),
  makeSlot("slot-7", "JSS 2A", "Fri", 1, "Mathematics", "t-okafor"),
  makeSlot("slot-18", "JSS 2A", "Fri", 2, "Basic Science", "t-okafor"),
  makeSlot("slot-19", "JSS 2A", "Fri", 3, "English Language", "t-adewale"),
  makeSlot("slot-8", "SS 1B", "Mon", 1, "Physics", "t-musa"),
  makeSlot("slot-9", "SS 1B", "Tue", 2, "Chemistry", "t-uche"),
  makeSlot("slot-10", "SS 1B", "Wed", 1, "English Language", "t-adewale"),
  makeSlot("slot-11", "SS 1B", "Thu", 2, "Physics", "t-musa"),
  makeSlot("slot-12", "SS 1B", "Fri", 2, "Chemistry", "t-uche"),
  makeSlot("slot-13", "Primary 5A", "Mon", 2, "Basic Science", "t-okafor"),
  makeSlot("slot-14", "Primary 5A", "Tue", 1, "Mathematics", "t-onyeka"),
  makeSlot("slot-15", "Primary 5A", "Wed", 3, "English Language", "t-adewale"),
  makeSlot("slot-16", "Primary 5A", "Thu", 1, "Basic Science", "t-onyeka"),
  makeSlot("slot-17", "Primary 5A", "Fri", 1, "Mathematics", "t-onyeka"),
];

// // TODO: Replace with real API - Phase Backend
const announcementsStore: Announcement[] = [
  {
    id: "a-1",
    title: "First Term Resumption & Fee Reminder",
    body: "Parents are reminded that Term 1 invoices can be settled securely via Paystack on the portal.",
    audience: "All Parents",
    audienceType: "parents",
    sentAt: "2026-12-12",
    recipients: 492,
    delivered: 492,
  },
  {
    id: "a-2",
    title: "Inter-House Sports Practice",
    body: "All students should come with their house sports kits on Fridays.",
    audience: "Whole School",
    audienceType: "whole-school",
    sentAt: "2026-12-05",
    recipients: 980,
    delivered: 980,
  },
];

// // TODO: Replace with real API - Phase Backend
export interface TeacherMessage {
  id: string;
  className: string;
  title: string;
  body: string;
  recipients: number;
  sentAt: string;
}

// // TODO: Replace with real API - Phase Backend
const teacherMessagesStore: TeacherMessage[] = [
  {
    id: "tm-1",
    className: "JSS 2A",
    title: "Basic Science Practical Reminder",
    body: "Please ensure students bring their practical notebooks and safety goggles for Thursday's Basic Science practical.",
    recipients: 38,
    sentAt: "2026-12-15",
  },
];

// // TODO: Replace with real API - Phase Backend
const notificationsStore: AppNotification[] = [
  {
    id: "n-1",
    kind: "payment",
    title: "Paystack Receipt Ready",
    body: "₦125,000 payment for Folake Balogun confirmed.",
    time: "28 mins ago",
    read: false,
  },
  {
    id: "n-2",
    kind: "results",
    title: "Term 1 Results Published",
    body: "JSS 2A report cards are now available for PDF download.",
    time: "2 hours ago",
    read: false,
  },
  {
    id: "n-3",
    kind: "attendance",
    title: "Attendance synced",
    body: "JSS 2A attendance for 18 Dec 2026 was synced to the school register.",
    time: "Yesterday",
    read: true,
  },
  {
    id: "n-4",
    kind: "general",
    title: "Inter-House Sports Practice",
    body: "Remember to bring house sports kits every Friday this term.",
    time: "05 Dec 2026",
    read: true,
  },
];

// // TODO: Replace with real API - Phase Backend
const overviewData: SchoolOverview = {
  session: "2026/2027",
  term: "First Term",
  week: "Week 11",
  activeStudents: 504,
  teachers: 30,
  classes: 18,
  attendanceRate: 94.8,
  presentToday: 478,
  absentToday: 18,
  lateToday: 8,
  feesCollected: 52400000,
  feesBilled: 62000000,
  feesOutstanding: 9600000,
  overdueInvoices: 64,
  weeklyCollections: [
    { week: "Wk 1", amountMillions: 18.2 },
    { week: "Wk 2", amountMillions: 14.5 },
    { week: "Wk 3", amountMillions: 8.4 },
    { week: "Wk 4", amountMillions: 5.1 },
    { week: "Wk 5", amountMillions: 3.8 },
    { week: "Wk 6", amountMillions: 2.4 },
  ],
  recentActivity: [
    { id: "act-1", icon: "attendance", text: "JSS 2A attendance submitted by Mrs. Ngozi Okafor", time: "10 mins ago" },
    { id: "act-2", icon: "payment", text: "Paystack payment ₦125,000 received for Zainab Bello", time: "28 mins ago" },
    { id: "act-3", icon: "grading", text: "SS 1B Mathematics CA scores submitted for review", time: "1 hour ago" },
  ],
};

// // TODO: Replace with real API - Phase Backend
const todayClasses = [
  {
    id: "tc-1",
    className: "JSS 2A",
    subject: "Basic Science",
    time: "08:00 AM – 08:45 AM",
    room: "Room 12",
    state: "Done" as const,
  },
  {
    id: "tc-2",
    className: "Primary 5A",
    subject: "Mathematics",
    time: "10:00 AM – 10:45 AM",
    room: "Room 14",
    state: "Next" as const,
  },
];

/* -------------------------------------------------------------------------- */
/* Attendance & grade sheets (in-memory stores)                               */
/* -------------------------------------------------------------------------- */

export interface AttendanceRosterRow {
  studentId: string;
  fullName: string;
  admissionNo: string;
  status: AttendanceStatus;
}

// // TODO: Replace with real API - Phase Backend
const attendanceStore: Record<string, Record<string, AttendanceStatus>> = {};

function defaultAttendanceFor(className: string): Record<string, AttendanceStatus> {
  const overrides: Record<string, AttendanceStatus> = {
    "s-zainab": "Present",
    "s-chinedu": "Present",
    "s-ifeanyi": "Present",
    "s-folake": "Absent",
    "s-damilola": "Late",
    "s-tobiloba": "Present",
    "s-aisha": "Late",
    "s-simisola": "Excused",
    "s-toluwase": "Present",
    "s-ayomide": "Present",
  };
  const result: Record<string, AttendanceStatus> = {};
  for (const student of studentsStore) {
    if (student.className === className) {
      result[student.id] = overrides[student.id] ?? "Present";
    }
  }
  return result;
}

export interface GradeSheetRow {
  studentId: string;
  fullName: string;
  admissionNo: string;
  ca1: number;
  ca2: number;
  exam: number;
}

interface SavedGradeSheet {
  rows: GradeSheetRow[];
  status: GradeSheetStatus;
  updatedAt: string;
}

// // TODO: Replace with real API - Phase Backend
const gradeSheetStore: Record<string, SavedGradeSheet> = {};

// // TODO: Replace with real API - Phase Backend
const basicScienceSeeds: Record<string, { ca1: number; ca2: number; exam: number }> = {
  "s-zainab": { ca1: 18, ca2: 18, exam: 55 },
  "s-chinedu": { ca1: 18, ca2: 17, exam: 53 },
  "s-ifeanyi": { ca1: 17, ca2: 16, exam: 53 },
  "s-folake": { ca1: 17, ca2: 16, exam: 51 },
  "s-damilola": { ca1: 16, ca2: 15, exam: 47 },
};

function hashString(value: string): number {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash * 31 + value.charCodeAt(i)) % 9973;
  }
  return hash;
}

function splitTotal(total: number): { ca1: number; ca2: number; exam: number } {
  const ca1 = clamp(Math.round(total * 0.2), 0, 20);
  const ca2 = clamp(Math.round(total * 0.2), 0, 20);
  const exam = clamp(total - ca1 - ca2, 0, 60);
  return { ca1, ca2, exam };
}

function buildSeedRows(className: string, subject: string, term: string): GradeSheetRow[] {
  const roster = studentsStore
    .filter((student) => student.className === className)
    .sort((a, b) => a.lastName.localeCompare(b.lastName));
  return roster.map((student) => {
    const base = clamp(Math.round(student.averageScore), 40, 96);
    let parts: { ca1: number; ca2: number; exam: number };
    if (className === "JSS 2A" && subject === "Basic Science" && term === "Term 1" && basicScienceSeeds[student.id]) {
      parts = basicScienceSeeds[student.id]!;
    } else {
      const offset = (hashString(`${student.id}-${subject}-${term}`) % 11) - 5;
      parts = splitTotal(clamp(base + offset, 42, 96));
    }
    return {
      studentId: student.id,
      fullName: `${student.lastName}, ${student.firstName}`,
      admissionNo: student.admissionNo,
      ...parts,
    };
  });
}

function gradeKey(className: string, subject: string, term: string): string {
  return `${className}|${subject}|${term}`;
}

/* -------------------------------------------------------------------------- */
/* Parent & student portal seed data                                          */
/* -------------------------------------------------------------------------- */

// // TODO: Replace with real API - Phase Backend
const parentChildrenBase: Record<string, Omit<ParentChild, "feeStatus" | "amountDue">> = {
  "s-folake": {
    studentId: "s-folake",
    label: "Folake Balogun",
    className: "JSS 2A",
    admissionNo: "LHS/2025/0218",
    attendanceRate: 96.2,
    presentDays: 51,
    absentDays: 0,
    lateDays: 2,
    average: 84.5,
    grade: "A",
    position: 4,
    classSize: 38,
    invoiceId: "INV-2026-0842",
    dueDate: "2027-01-15",
    feeBreakdown: [
      { label: "Tuition Fee (JSS 2)", amount: 95000 },
      { label: "Science Lab & ICT Levy", amount: 20000 },
      { label: "Exam & Stationery", amount: 10000 },
    ],
    results: [
      { subject: "Mathematics", ca: "35/40", exam: "52/60", percent: 87, grade: "A" },
      { subject: "Basic Science", ca: "33/40", exam: "51/60", percent: 84, grade: "A" },
      { subject: "English Language", ca: "32/40", exam: "48/60", percent: 80, grade: "A" },
      { subject: "Civic Education", ca: "35/40", exam: "51/60", percent: 86, grade: "A" },
      { subject: "Computer Studies", ca: "34/40", exam: "51/60", percent: 85, grade: "A" },
      { subject: "French", ca: "33/40", exam: "52/60", percent: 85, grade: "A" },
    ],
    attendanceLog: [
      { date: "2026-12-18", status: "Present" },
      { date: "2026-12-17", status: "Present" },
      { date: "2026-12-16", status: "Late", note: "Arrived 08:15 AM" },
      { date: "2026-12-15", status: "Present" },
      { date: "2026-12-14", status: "Present" },
      { date: "2026-12-11", status: "Present" },
      { date: "2026-12-10", status: "Present" },
      { date: "2026-12-09", status: "Present" },
      { date: "2026-12-08", status: "Present" },
      { date: "2026-12-07", status: "Late", note: "School bus delay" },
    ],
  },
  "s-ayomide": {
    studentId: "s-ayomide",
    label: "Ayomide Balogun",
    className: "Primary 5A",
    admissionNo: "LHS/2025/0277",
    attendanceRate: 98.1,
    presentDays: 53,
    absentDays: 0,
    lateDays: 2,
    average: 88,
    grade: "A",
    position: 2,
    classSize: 32,
    invoiceId: "INV-2026-0852",
    dueDate: "2027-01-15",
    feeBreakdown: [
      { label: "Tuition Fee (Primary 5)", amount: 85000 },
      { label: "Books & ICT Levy", amount: 15000 },
      { label: "Exam & Stationery", amount: 10000 },
    ],
    results: [
      { subject: "Mathematics", ca: "36/40", exam: "54/60", percent: 90, grade: "A" },
      { subject: "English Language", ca: "34/40", exam: "52/60", percent: 86, grade: "A" },
      { subject: "Basic Science", ca: "35/40", exam: "53/60", percent: 88, grade: "A" },
      { subject: "Civic Education", ca: "34/40", exam: "54/60", percent: 88, grade: "A" },
      { subject: "Computer Studies", ca: "35/40", exam: "53/60", percent: 88, grade: "A" },
    ],
    attendanceLog: [
      { date: "2026-12-18", status: "Present" },
      { date: "2026-12-17", status: "Present" },
      { date: "2026-12-16", status: "Present" },
      { date: "2026-12-15", status: "Late", note: "Arrived 08:10 AM" },
      { date: "2026-12-14", status: "Present" },
      { date: "2026-12-11", status: "Present" },
      { date: "2026-12-10", status: "Present" },
      { date: "2026-12-09", status: "Present" },
      { date: "2026-12-08", status: "Present" },
      { date: "2026-12-07", status: "Late", note: "Arrived 08:12 AM" },
    ],
  },
};

// // TODO: Replace with real API - Phase Backend
const studentPortalBase: StudentPortalData = {
  fullName: "Chinedu Okafor",
  admissionNo: "LHS/2025/0189",
  className: "JSS 2A",
  gender: "Male",
  parentName: "Mr. Emeka Okafor",
  parentPhone: "0806 222 3344",
  attendanceRate: 98.1,
  presentDays: 52,
  absentDays: 0,
  lateDays: 1,
  average: 82,
  grade: "A",
  position: 3,
  classSize: 38,
  results: [
    { subject: "Mathematics", ca1: 17, ca2: 17, exam: 51, total: 85, grade: "A", teacher: "Mrs. Ngozi Okafor" },
    { subject: "Basic Science", ca1: 17, ca2: 16, exam: 51, total: 84, grade: "A", teacher: "Mrs. Ngozi Okafor" },
    { subject: "English Language", ca1: 16, ca2: 16, exam: 48, total: 80, grade: "A", teacher: "Ms. Folashade Adewale" },
    { subject: "Civic Education", ca1: 17, ca2: 16, exam: 49, total: 82, grade: "A", teacher: "Mrs. Grace Onyeka" },
    { subject: "Computer Studies", ca1: 16, ca2: 17, exam: 48, total: 81, grade: "A", teacher: "Mr. Babatunde Uche" },
    { subject: "French", ca1: 16, ca2: 16, exam: 48, total: 80, grade: "A", teacher: "Ms. Folashade Adewale" },
  ],
  attendanceLog: [
    { date: "2026-12-18", status: "Present" },
    { date: "2026-12-17", status: "Present" },
    { date: "2026-12-16", status: "Present" },
    { date: "2026-12-15", status: "Late", note: "Arrived 08:05 AM" },
    { date: "2026-12-14", status: "Present" },
    { date: "2026-12-11", status: "Present" },
    { date: "2026-12-10", status: "Present" },
    { date: "2026-12-09", status: "Present" },
    { date: "2026-12-08", status: "Present" },
    { date: "2026-12-07", status: "Present" },
  ],
};

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

function buildParentChild(id: string): ParentChild | null {
  const base = parentChildrenBase[id];
  if (!base) return null;
  const invoice = invoicesStore.find((item) => item.id === base.invoiceId);
  const status: FeeStatus = invoice ? invoice.status : "Paid";
  const amountDue = status === "Paid" ? 0 : (invoice?.amount ?? 0);
  return { ...clone(base), feeStatus: status, amountDue };
}

function generateUniqueReference(): string {
  let reference = "";
  do {
    const stamp = Date.now().toString().slice(-6);
    const suffix = Math.floor(10 + Math.random() * 89);
    reference = `PSK-LHS-${stamp}${suffix}`;
  } while (paymentsStore.some((payment) => payment.reference === reference));
  return reference;
}

function datePart(iso: string): string {
  return iso.slice(0, 10);
}

/* -------------------------------------------------------------------------- */
/* Public mock API                                                            */
/* -------------------------------------------------------------------------- */

export const mockApi = {
  /* ---- School overview ---- */
  async getSchoolOverview(): Promise<SchoolOverview> {
    await delay(220);
    return clone(overviewData);
  },

  /* ---- Students ---- */
  async listStudents(): Promise<Student[]> {
    await delay(240);
    return clone(studentsStore);
  },

  async enrollStudent(input: EnrollStudentInput): Promise<Student> {
    await delay(550);
    const year = new Date().getFullYear();
    const seq = `${studentsStore.length + 13}`.padStart(4, "0");
    const invoiceAmount = input.className === "Primary 5A" ? 110000 : input.className === "SS 1B" ? 145000 : 125000;
    const newStudent: Student = {
      id: `s-${Date.now()}`,
      admissionNo: `LHS/${year}/${seq}`,
      firstName: input.firstName.trim(),
      lastName: input.lastName.trim(),
      className: input.className,
      gender: input.gender,
      parentName: input.parentName.trim(),
      parentPhone: input.parentPhone.trim(),
      parentEmail: input.parentEmail.trim(),
      feeStatus: "Pending",
      feeBalance: invoiceAmount,
      feePlan: input.feePlan,
      medicalNotes: input.medicalNotes.trim(),
      active: true,
      attendanceRate: 100,
      presentDays: 0,
      absentDays: 0,
      lateDays: 0,
      averageScore: 0,
      classPosition: 0,
    };
    studentsStore.unshift(newStudent);
    const invoice: Invoice = {
      id: `INV-2026-${900 + studentsStore.length}`,
      studentId: newStudent.id,
      studentName: `${newStudent.firstName} ${newStudent.lastName}`,
      className: newStudent.className,
      term: "Term 1",
      session: "2026/2027",
      amount: invoiceAmount,
      status: "Pending",
      dueDate: "2027-01-15",
      issuedDate: "2026-12-18",
    };
    invoicesStore.unshift(invoice);
    return clone(newStudent);
  },

  async updateStudent(
    id: string,
    input: { className: string; parentName: string; parentPhone: string },
  ): Promise<Student> {
    await delay(400);
    const student = studentsStore.find((item) => item.id === id);
    if (!student) throw new Error("Student not found.");
    student.className = input.className;
    student.parentName = input.parentName.trim();
    student.parentPhone = input.parentPhone.trim();
    return clone(student);
  },

  async setStudentActive(id: string, active: boolean): Promise<Student> {
    await delay(400);
    const student = studentsStore.find((item) => item.id === id);
    if (!student) throw new Error("Student not found.");
    student.active = active;
    return clone(student);
  },

  /* ---- Teachers ---- */
  async listTeachers(): Promise<Teacher[]> {
    await delay(240);
    // Salaries are deliberately excluded from the list payload.
    return clone(teachersStore);
  },

  async getTeacherSalary(teacherId: string, requesterRole: string): Promise<number> {
    await delay(120);
    if (requesterRole !== "admin") throw new Error("Not permitted to view staff salary.");
    const salary = privateSalaries[teacherId];
    if (salary === undefined) throw new Error("Salary record not found.");
    return salary;
  },

  async addTeacher(input: AddTeacherInput): Promise<Teacher> {
    await delay(500);
    const id = `t-${Date.now()}`;
    const teacher: Teacher = {
      id,
      name: input.fullName.trim(),
      initials: input.fullName
        .replace(/^(Mrs\.|Mr\.|Ms\.|Dr\.|Miss)\s+/i, "")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]!.toUpperCase())
        .join(""),
      email: input.email.trim().toLowerCase(),
      primarySubject: input.primarySubject,
      subjects: [input.primarySubject],
      classTeacherOf: null,
      status: "Active",
      yearsAtSchool: 0,
    };
    teachersStore.push(teacher);
    privateSalaries[id] = input.salary;
    if (input.assignedClass) {
      const target = classesStore.find((item) => item.name === input.assignedClass);
      if (target && !target.subjects.some((entry) => entry.subject === input.primarySubject)) {
        target.subjects.push({ subject: input.primarySubject, teacherId: id });
      }
    }
    return clone(teacher);
  },

  /* ---- Classes ---- */
  async listClasses(): Promise<ClassRoom[]> {
    await delay(220);
    return clone(classesStore);
  },

  async createClass(input: CreateClassInput): Promise<ClassRoom> {
    await delay(450);
    if (classesStore.some((item) => item.name.toLowerCase() === input.name.toLowerCase())) {
      throw new Error("A class with that name already exists.");
    }
    const created: ClassRoom = {
      id: `c-${Date.now()}`,
      name: input.name.trim(),
      level: input.level,
      studentCount: 0,
      classTeacherId: input.classTeacherId,
      subjects: [],
    };
    classesStore.push(created);
    const teacher = teachersStore.find((item) => item.id === input.classTeacherId);
    if (teacher) {
      teacher.classTeacherOf = created.name;
      classesStore.push({
        ...created,
        subjects: [{ subject: teacher.primarySubject, teacherId: teacher.id }],
      });
      classesStore.splice(classesStore.indexOf(created), 1);
      return clone({ ...created, subjects: [{ subject: teacher.primarySubject, teacherId: teacher.id }] });
    }
    return clone(created);
  },

  async assignTeacher(input: AssignTeacherInput): Promise<ClassRoom> {
    await delay(420);
    const target = classesStore.find((item) => item.name === input.className);
    if (!target) throw new Error("Class not found.");
    const existing = target.subjects.find((entry) => entry.subject === input.subject);
    if (existing) existing.teacherId = input.teacherId;
    else target.subjects.push({ subject: input.subject, teacherId: input.teacherId });
    if (input.makeClassTeacher) {
      target.classTeacherId = input.teacherId;
      const teacher = teachersStore.find((item) => item.id === input.teacherId);
      if (teacher) teacher.classTeacherOf = target.name;
    }
    return clone(target);
  },

  /* ---- Fees ---- */
  async getFees(): Promise<{ feeItems: FeeItem[]; invoices: Invoice[]; payments: Payment[] }> {
    await delay(240);
    return {
      feeItems: clone(feeItemsStore),
      invoices: clone(invoicesStore),
      payments: clone([...paymentsStore].sort((a, b) => b.date.localeCompare(a.date))),
    };
  },

  async generateInvoices(input: GenerateInvoicesInput): Promise<Invoice[]> {
    await delay(700);
    const feeItem = feeItemsStore.find((item) => item.id === input.feeItemId);
    if (!feeItem) throw new Error("Fee item not found.");
    const roster = studentsStore.filter((student) => student.className === input.className);
    if (roster.length === 0) throw new Error("No students found for that class.");
    if (invoicesStore.some((invoice) => invoice.term === input.term && roster.some((s) => s.id === invoice.studentId))) {
      throw new Error(`Invoices for ${input.className} ${input.term} have already been generated.`);
    }
    const created: Invoice[] = roster.map((student, index) => ({
      id: `INV-2027-${input.term === "Term 2" ? "T2" : "T3"}-${input.className.replace(/[^A-Za-z0-9]/g, "").toUpperCase()}-${String(index + 1).padStart(2, "0")}`,
      studentId: student.id,
      studentName: `${student.firstName} ${student.lastName}`,
      className: student.className,
      term: input.term,
      session: "2026/2027",
      amount: feeItem.amount,
      status: "Pending",
      dueDate: input.dueDate,
      issuedDate: "2026-12-18",
    }));
    invoicesStore.unshift(...created);
    return clone(created);
  },

  async sendPaymentReminder(invoiceId: string): Promise<{ sent: boolean; invoiceId: string }> {
    await delay(350);
    return { sent: true, invoiceId };
  },

  /* ---- Results & timetable ---- */
  async listResultSubmissions(): Promise<{ submissions: ClassSubmission[]; locked: boolean }> {
    await delay(240);
    return { submissions: clone(submissionsStore), locked: resultsLocked };
  },

  async approveSubmission(className: string): Promise<ClassSubmission> {
    await delay(420);
    const submission = submissionsStore.find((item) => item.className === className);
    if (!submission) throw new Error("Submission not found.");
    submission.approved = true;
    submission.submittedCount = submission.totalSubjects;
    submission.awaitingSubject = undefined;
    return clone(submission);
  },

  async publishAndLockResults(): Promise<{ locked: boolean }> {
    await delay(650);
    resultsLocked = true;
    submissionsStore.forEach((item) => {
      item.approved = true;
      item.submittedCount = item.totalSubjects;
      item.awaitingSubject = undefined;
    });
    return { locked: true };
  },

  async getTimetable(): Promise<TimetableSlot[]> {
    await delay(220);
    return clone(timetableStore);
  },

  async saveTimetable(slots: TimetableSlot[]): Promise<TimetableSlot[]> {
    await delay(450);
    timetableStore = clone(slots);
    return clone(timetableStore);
  },

  /* ---- Announcements ---- */
  async listAnnouncements(): Promise<Announcement[]> {
    await delay(240);
    return clone(announcementsStore);
  },

  async publishAnnouncement(input: {
    title: string;
    body: string;
    audienceType: Announcement["audienceType"];
    className?: string;
  }): Promise<Announcement> {
    await delay(550);
    let audience = "Whole School";
    let recipients = 980;
    if (input.audienceType === "parents") {
      audience = "All Parents";
      recipients = 492;
    } else if (input.audienceType === "specific-class") {
      const cls = classesStore.find((item) => item.name === input.className);
      audience = `${input.className ?? "JSS 2A"} Parents Only`;
      recipients = cls?.studentCount ?? 38;
    }
    const created: Announcement = {
      id: `a-${Date.now()}`,
      title: input.title.trim(),
      body: input.body.trim(),
      audience,
      audienceType: input.audienceType,
      sentAt: "2026-12-18",
      recipients,
      delivered: recipients,
    };
    announcementsStore.unshift(created);
    return clone(created);
  },

  /* ---- Notifications ---- */
  async getNotifications(): Promise<AppNotification[]> {
    await delay(200);
    return clone(notificationsStore);
  },

  async markAllNotificationsRead(): Promise<AppNotification[]> {
    await delay(200);
    notificationsStore.forEach((item) => {
      item.read = true;
    });
    return clone(notificationsStore);
  },

  async markNotificationRead(id: string): Promise<AppNotification[]> {
    await delay(120);
    const target = notificationsStore.find((item) => item.id === id);
    if (target) target.read = true;
    return clone(notificationsStore);
  },

  /* ---- Teacher: dashboard / attendance / grades / schedule ---- */
  async getTeacherDashboard(): Promise<{
    teacher: Teacher;
    todayClasses: typeof todayClasses;
    classSnapshot: { className: string; students: number; attendance: string };
  }> {
    await delay(220);
    const teacher = teachersStore.find((item) => item.id === "t-okafor") ?? teachersStore[0]!;
    return {
      teacher: clone(teacher),
      todayClasses: clone(todayClasses),
      classSnapshot: { className: "JSS 2A", students: 38, attendance: "96.2%" },
    };
  },

  async getOwnSalary(teacherId: string): Promise<{ salary: number }> {
    await delay(200);
    const salary = privateSalaries[teacherId];
    if (salary === undefined) throw new Error("Salary record not found.");
    return { salary };
  },

  async listAttendance(className: string, date: string): Promise<AttendanceRosterRow[]> {
    await delay(240);
    const key = `${className}|${date}`;
    const saved = attendanceStore[key] ?? defaultAttendanceFor(className);
    return studentsStore
      .filter((student) => student.className === className)
      .map((student) => ({
        studentId: student.id,
        fullName: `${student.lastName}, ${student.firstName}`,
        admissionNo: student.admissionNo,
        status: saved[student.id] ?? "Present",
      }));
  },

  async submitAttendance(
    className: string,
    date: string,
    statuses: Record<string, AttendanceStatus>,
  ): Promise<{ saved: boolean; className: string; date: string }> {
    await delay(600);
    attendanceStore[`${className}|${date}`] = { ...statuses };
    return { saved: true, className, date };
  },

  async getGradeSheet(
    className: string,
    subject: string,
    term: string,
  ): Promise<{ rows: GradeSheetRow[]; status: GradeSheetStatus; updatedAt: string | null; locked: boolean }> {
    await delay(240);
    const locked = resultsLocked && term === "Term 1";
    const saved = gradeSheetStore[gradeKey(className, subject, term)];
    if (saved) {
      return { rows: clone(saved.rows), status: saved.status, updatedAt: saved.updatedAt, locked };
    }
    return { rows: buildSeedRows(className, subject, term), status: "Draft", updatedAt: null, locked };
  },

  async saveGradeSheet(
    className: string,
    subject: string,
    term: string,
    rows: GradeSheetRow[],
    status: GradeSheetStatus,
  ): Promise<{ saved: boolean; status: GradeSheetStatus; updatedAt: string }> {
    await delay(550);
    if (resultsLocked && term === "Term 1") {
      throw new Error("Term 1 results are locked. Contact the school admin to reopen.");
    }
    const updatedAt = new Date().toISOString();
    gradeSheetStore[gradeKey(className, subject, term)] = { rows: clone(rows), status, updatedAt };
    return { saved: true, status, updatedAt };
  },

  async listTeacherMessages(): Promise<TeacherMessage[]> {
    await delay(200);
    return clone(teacherMessagesStore);
  },

  async sendTeacherMessage(input: { className: string; title: string; body: string }): Promise<TeacherMessage> {
    await delay(550);
    const cls = classesStore.find((item) => item.name === input.className);
    const created: TeacherMessage = {
      id: `tm-${Date.now()}`,
      className: input.className,
      title: input.title.trim(),
      body: input.body.trim(),
      recipients: cls?.studentCount ?? 38,
      sentAt: new Date().toISOString().slice(0, 10),
    };
    teacherMessagesStore.unshift(created);
    return clone(created);
  },

  async getTeacherSchedule(): Promise<{
    slots: TimetableSlot[];
    classes: ClassRoom[];
    teacher: Teacher;
  }> {
    await delay(220);
    const teacher = teachersStore.find((item) => item.id === "t-okafor") ?? teachersStore[0]!;
    const slots = timetableStore
      .filter((slot) => slot.teacherId === "t-okafor")
      .sort((a, b) => {
        const dayDiff = DAYS.indexOf(a.day) - DAYS.indexOf(b.day);
        return dayDiff !== 0 ? dayDiff : a.period - b.period;
      });
    return { slots: clone(slots), classes: clone(classesStore), teacher: clone(teacher) };
  },

  /* ---- Parent portal ---- */
  async getParentChildren(): Promise<ParentChild[]> {
    await delay(220);
    return ["s-folake", "s-ayomide"]
      .map((id) => buildParentChild(id))
      .filter((child): child is ParentChild => child !== null);
  },

  async getParentChild(id: string): Promise<ParentChild> {
    await delay(200);
    const child = buildParentChild(id);
    if (!child) throw new Error("Child record not found.");
    return child;
  },

  async getParentPaymentHistory(childId: string): Promise<ParentPaymentHistoryItem[]> {
    await delay(220);
    const extra: ParentPaymentHistoryItem[] = paymentsStore
      .filter((payment) => payment.studentId === childId)
      .map((payment) => ({
        id: payment.id,
        label: `First Term Tuition (2026/2027)`,
        date: datePart(payment.date),
        channel: payment.channel,
        amount: payment.amount,
        status: payment.status,
        reference: payment.reference,
      }));
    return clone([...extra, ...(parentPaymentHistoryStore[childId] ?? [])]);
  },

  async recordPaystackPayment(input: { childId: string; invoiceId: string; amount: number }): Promise<Payment> {
    await delay(1100);
    const invoice = invoicesStore.find((item) => item.id === input.invoiceId);
    if (!invoice) throw new Error("Invoice not found.");
    if (invoice.status === "Paid") throw new Error("This invoice has already been settled.");
    const child = buildParentChild(input.childId);
    const student = studentsStore.find((item) => item.id === input.childId);
    const reference = generateUniqueReference();
    const payment: Payment = {
      id: `p-${Date.now()}`,
      reference,
      invoiceId: invoice.id,
      studentId: input.childId,
      studentName: student ? `${student.firstName} ${student.lastName}` : (child?.label ?? "Student"),
      className: invoice.className,
      amount: input.amount,
      channel: "Paystack Card" as PaymentChannel,
      status: "Paid",
      date: new Date().toISOString(),
      verified: true,
    };
    invoice.status = "Paid";
    if (student) {
      student.feeStatus = "Paid";
      student.feeBalance = 0;
    }
    paymentsStore.unshift(payment);
    return clone(payment);
  },

  /* ---- Student portal ---- */
  async getStudentPortal(studentId: string): Promise<StudentPortalData> {
    await delay(220);
    const student = studentsStore.find((item) => item.id === studentId) ?? studentsStore.find((s) => s.id === "s-chinedu");
    const portal = clone(studentPortalBase);
    if (student) {
      portal.fullName = `${student.firstName} ${student.lastName}`;
      portal.admissionNo = student.admissionNo;
      portal.className = student.className;
      portal.parentName = student.parentName;
      portal.parentPhone = student.parentPhone;
      portal.gender = student.gender;
    }
    return portal;
  },

  async getClassTimetable(className: string): Promise<TimetableSlot[]> {
    await delay(220);
    return clone(timetableStore.filter((slot) => slot.className === className));
  },
};

export type MockApi = typeof mockApi;
export { gradeForScore, clone };
export type { SubjectResult };
