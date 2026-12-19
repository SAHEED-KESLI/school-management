import type { LucideIcon } from "lucide-react";
import {
  CalendarDays,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Users,
  Wallet,
} from "lucide-react";
import type { Role } from "@/types";

export interface NavItem {
  label: string;
  shortLabel?: string;
  to: string;
  icon: LucideIcon;
  /** Match only the exact path (used for dashboard roots). */
  end?: boolean;
  /** Action item (e.g. Sign out) rendered as a button instead of a link. */
  action?: "logout";
}

export const superAdminNav: NavItem[] = [
  { label: "Dashboard", to: "/admin/dashboard", icon: LayoutDashboard, end: true },
  { label: "Schools", to: "/admin/schools", icon: LayoutDashboard },
  { label: "Invitations", to: "/admin/invitations", icon: Users },
  { label: "Approvals", to: "/admin/approvals", icon: ClipboardCheck },
];

export const schoolAdminNav: NavItem[] = [
  { label: "Dashboard", to: "/admin/dashboard", icon: LayoutDashboard, end: true },
  { label: "Students", to: "/admin/students", icon: Users },
  { label: "Teachers & Classes", to: "/admin/teachers", icon: GraduationCap },
  { label: "Fees & Paystack", to: "/admin/fees", icon: Wallet },
  { label: "Results & Timetable", to: "/admin/results", icon: ClipboardCheck },
  { label: "Announcements", to: "/admin/announcements", icon: Megaphone },
  { label: "Invitations", to: "/admin/invitations", icon: Users },
  { label: "Approvals", to: "/admin/approvals", icon: ClipboardCheck },
];

export const adminBottomNav: NavItem[] = [
  { label: "Home", shortLabel: "Home", to: "/admin/dashboard", icon: LayoutDashboard, end: true },
  { label: "Students", shortLabel: "Students", to: "/admin/students", icon: Users },
  { label: "Fees", shortLabel: "Fees", to: "/admin/fees", icon: Wallet },
  { label: "Results", shortLabel: "Results", to: "/admin/results", icon: ClipboardCheck },
  { label: "Alerts", shortLabel: "Alerts", to: "/admin/announcements", icon: Megaphone },
];

export const superAdminBottomNav: NavItem[] = [
  { label: "Home", shortLabel: "Home", to: "/admin/dashboard", icon: LayoutDashboard, end: true },
  { label: "Schools", shortLabel: "Schools", to: "/admin/schools", icon: LayoutDashboard },
  { label: "Invitations", shortLabel: "Invites", to: "/admin/invitations", icon: Users },
  { label: "Approvals", shortLabel: "Approvals", to: "/admin/approvals", icon: ClipboardCheck },
  { label: "Sign out", to: "#logout", icon: LogOut, action: "logout" },
];

export const schoolAdminBottomNav: NavItem[] = [
  ...adminBottomNav,
  { label: "Invitations", shortLabel: "Invites", to: "/admin/invitations", icon: Users },
  { label: "Approvals", shortLabel: "Approvals", to: "/admin/approvals", icon: ClipboardCheck },
  { label: "Sign out", to: "#logout", icon: LogOut, action: "logout" },
];

export const teacherNav: NavItem[] = [
  { label: "Home", to: "/teacher/dashboard", icon: LayoutDashboard, end: true },
  { label: "Attendance", to: "/teacher/attendance", icon: ClipboardCheck },
  { label: "Grades", to: "/teacher/grades", icon: GraduationCap },
  { label: "Schedule", to: "/teacher/schedule", icon: CalendarDays },
];

export const parentNav: NavItem[] = [
  { label: "Home", to: "/parent/dashboard", icon: LayoutDashboard, end: true },
  {
    label: "Academics",
    to: "/parent/academics?tab=results",
    icon: GraduationCap,
    // Match the pathname regardless of ?tab=…
  },
  { label: "School Fees", to: "/parent/fees", icon: Wallet },
];

export const parentBottomNav: NavItem[] = [
  { label: "Home", to: "/parent/dashboard", icon: LayoutDashboard, end: true },
  { label: "Academics", to: "/parent/academics?tab=results", icon: GraduationCap },
  { label: "Attend", to: "/parent/academics?tab=attendance", icon: CalendarDays },
  { label: "Fees", to: "/parent/fees", icon: Wallet },
  { label: "Sign out", to: "#logout", icon: LogOut, action: "logout" },
];

export const studentNav: NavItem[] = [
  { label: "Home", to: "/student/dashboard", icon: LayoutDashboard, end: true },
  { label: "My Academics", to: "/student/academics?tab=timetable", icon: GraduationCap },
];

export const studentBottomNav: NavItem[] = [
  { label: "Home", to: "/student/dashboard", icon: LayoutDashboard, end: true },
  { label: "Timetable", to: "/student/academics?tab=timetable", icon: CalendarDays },
  { label: "Results", to: "/student/academics?tab=results", icon: GraduationCap },
  { label: "Attend", to: "/student/academics?tab=attendance", icon: ClipboardCheck },
  { label: "Sign out", to: "#logout", icon: LogOut, action: "logout" },
];

export const teacherBottomNav: NavItem[] = [
  ...teacherNav,
  { label: "Sign out", to: "#logout", icon: LogOut, action: "logout" },
];

export const roleMeta: Record<Role, { portalLabel: string; notificationsPath: string }> = {
  super_admin: { portalLabel: "Super Admin Portal", notificationsPath: "/notifications" },
  school_admin: { portalLabel: "School Admin Portal", notificationsPath: "/notifications" },
  admin: { portalLabel: "Admin Portal", notificationsPath: "/notifications" },
  teacher: { portalLabel: "Teacher Portal", notificationsPath: "/notifications" },
  parent: { portalLabel: "Parent Portal", notificationsPath: "/notifications" },
  student: { portalLabel: "Student Portal", notificationsPath: "/notifications" },
};

export function sidebarNavForRole(role: Role): NavItem[] {
  switch (role) {
    case "super_admin":
      return superAdminNav;
    case "school_admin":
    case "admin":
      return schoolAdminNav;
    case "teacher":
      return teacherNav;
    case "parent":
      return parentNav;
    case "student":
      return studentNav;
  }
}

export function bottomNavForRole(role: Role): NavItem[] {
  switch (role) {
    case "super_admin":
      return superAdminBottomNav;
    case "school_admin":
    case "admin":
      return schoolAdminBottomNav;
    case "teacher":
      return teacherBottomNav;
    case "parent":
      return parentBottomNav;
    case "student":
      return studentBottomNav;
  }
}

const PAGE_TITLES: { match: RegExp; title: string }[] = [
  { match: /^\/admin\/dashboard/, title: "Admin Dashboard" },
  { match: /^\/admin\/students/, title: "Students" },
  { match: /^\/admin\/teachers/, title: "Teachers & Classes" },
  { match: /^\/admin\/fees/, title: "Fees & Paystack" },
  { match: /^\/admin\/results/, title: "Results & Timetable" },
  { match: /^\/admin\/announcements/, title: "Announcements" },
  { match: /^\/admin\/schools/, title: "Schools" },
  { match: /^\/admin\/invitations/, title: "Invitations" },
  { match: /^\/admin\/approvals/, title: "Approval Requests" },
  { match: /^\/teacher\/dashboard/, title: "Teacher Dashboard" },
  { match: /^\/teacher\/attendance/, title: "Attendance Entry" },
  { match: /^\/teacher\/grades/, title: "Grades Entry" },
  { match: /^\/teacher\/schedule/, title: "Schedule & Parents" },
  { match: /^\/parent\/dashboard/, title: "Parent Dashboard" },
  { match: /^\/parent\/fees/, title: "School Fees" },
  { match: /^\/parent\/academics/, title: "Academics & Report Card" },
  { match: /^\/student\/dashboard/, title: "Student Dashboard" },
  { match: /^\/student\/academics/, title: "My Academics" },
  { match: /^\/notifications/, title: "Notifications" },
];

export function pageTitleForPath(pathname: string): string {
  return PAGE_TITLES.find((entry) => entry.match.test(pathname))?.title ?? "Lighthouse Schools";
}
