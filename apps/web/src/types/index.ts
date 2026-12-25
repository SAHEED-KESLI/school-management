export type Role = "super_admin" | "school_admin" | "admin" | "teacher" | "parent" | "student";

export type AttendanceStatus = "Present" | "Absent" | "Late" | "Excused";

export type GradeLetter = "A" | "B" | "C" | "D" | "E" | "F";

export type FeeStatus = "Paid" | "Pending" | "Partial" | "Overdue";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  roleLabel: string;
  initials: string;
  subtitle: string;
  /** Account status: active or pending admin approval. */
  status: "active" | "pending";
  /** Bound school (admin/teacher/parent/student). */
  schoolId?: string;
  /** Linked teacher record (teachers only) — used to retrieve own salary. */
  teacherId?: string;
  /** Linked student record (students only). */
  studentId?: string;
  /** Linked children (parents only). */
  childIds?: string[];
}

export interface Student {
  id: string;
  admissionNo: string;
  firstName: string;
  lastName: string;
  className: string;
  gender: "Female" | "Male";
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  /** Parent portal profile-setup status: "active" | "pending" | null. */
  parentStatus?: "active" | "pending" | null;
  /** Student portal profile-setup status: "active" | "pending" | null. */
  portalStatus?: "active" | "pending" | null;
  feeStatus: FeeStatus;
  feeBalance: number;
  feePlan: string;
  medicalNotes: string;
  active: boolean;
  attendanceRate: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  averageScore: number;
  classPosition: number;
}

export interface Teacher {
  id: string;
  name: string;
  initials: string;
  email: string;
  primarySubject: string;
  subjects: string[];
  classTeacherOf: string | null;
  status: "Active" | "On Leave" | "Pending setup" | "Inactive";
  yearsAtSchool: number;
}

export interface ClassSubject {
  subject: string;
  teacherId: string;
}

export interface ClassRoom {
  id: string;
  name: string;
  level: "Primary" | "Junior" | "Senior";
  studentCount: number;
  classTeacherId: string;
  subjects: ClassSubject[];
}

export interface FeeItem {
  id: string;
  level: string;
  amount: number;
  description: string;
}

export interface Invoice {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  term: "Term 1" | "Term 2" | "Term 3";
  session: string;
  amount: number;
  status: FeeStatus;
  dueDate: string;
  issuedDate: string;
}

export type PaymentChannel = "Paystack Card" | "Paystack Transfer" | "Bank Transfer";

export interface Payment {
  id: string;
  reference: string;
  invoiceId: string;
  studentId: string;
  studentName: string;
  className: string;
  amount: number;
  channel: PaymentChannel;
  status: FeeStatus;
  date: string;
  verified: boolean;
}

export interface SubjectResult {
  subject: string;
  ca1: number; // out of 20
  ca2: number; // out of 20
  exam: number; // out of 60
  teacher: string;
}

export interface TermResult {
  studentId: string;
  term: "Term 1" | "Term 2" | "Term 3";
  session: string;
  subjects: SubjectResult[];
  average: number;
  grade: GradeLetter;
  position: number;
  classSize: number;
}

export interface GradeRowInput {
  ca1: number;
  ca2: number;
  exam: number;
}

export type GradeSheetStatus = "Draft" | "Submitted" | "Published" | "Locked";

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: string;
  audienceType: "whole-school" | "parents" | "specific-class";
  sentAt: string;
  recipients: number;
  delivered: number;
}

export type NotificationKind = "payment" | "results" | "attendance" | "general";

export interface AppNotification {
  id: string;
  kind: NotificationKind;
  title: string;
  body: string;
  time: string;
  read: boolean;
}

export interface TimetableSlot {
  id: string;
  className: string;
  day: DayName;
  period: number; // 1..4
  subject: string;
  teacherId: string;
}

export type DayName = "Mon" | "Tue" | "Wed" | "Thu" | "Fri";

export interface Period {
  index: number;
  label: string;
  time: string;
}

export interface ClassSubmission {
  className: string;
  studentCount: number;
  submittedCount: number;
  totalSubjects: number;
  submittedBy: string;
  awaitingSubject?: string;
  approved: boolean;
}

export interface ParentChild {
  studentId: string;
  label: string;
  className: string;
  admissionNo: string;
  attendanceRate: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  average: number;
  grade: GradeLetter;
  position: number;
  classSize: number;
  invoiceId: string;
  feeStatus: FeeStatus;
  amountDue: number;
  dueDate: string;
  feeBreakdown: { label: string; amount: number }[];
  results: {
    subject: string;
    ca: string;
    exam: string;
    percent: number;
    grade: GradeLetter;
  }[];
  attendanceLog: { date: string; status: AttendanceStatus; note?: string }[];
}

export interface ParentPaymentHistoryItem {
  id: string;
  label: string;
  date: string;
  channel: string;
  amount: number;
  status: FeeStatus;
  reference: string;
}

export interface StudentPortalData {
  fullName: string;
  admissionNo: string;
  className: string;
  gender: "Female" | "Male";
  parentName: string;
  parentPhone: string;
  attendanceRate: number;
  presentDays: number;
  absentDays: number;
  lateDays: number;
  average: number;
  grade: GradeLetter;
  position: number;
  classSize: number;
  results: {
    subject: string;
    ca1: number;
    ca2: number;
    exam: number;
    total: number;
    grade: GradeLetter;
    teacher: string;
  }[];
  attendanceLog: { date: string; status: AttendanceStatus; note?: string }[];
}

export interface SchoolOverview {
  session: string;
  term: string;
  week: string;
  activeStudents: number;
  teachers: number;
  classes: number;
  attendanceRate: number;
  presentToday: number;
  absentToday: number;
  lateToday: number;
  feesCollected: number;
  feesBilled: number;
  feesOutstanding: number;
  overdueInvoices: number;
  weeklyCollections: { week: string; amountMillions: number }[];
  recentActivity: { id: string; icon: "attendance" | "payment" | "grading"; text: string; time: string }[];
}
