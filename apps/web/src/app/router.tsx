import { Navigate, Outlet, Route, Routes } from "react-router-dom";
import { useAuth, homePathForRole } from "./auth-context";
import { ProtectedRoute } from "./protected-route";
import { ParentChildProvider } from "./parent-child-context";
import { AuthLayout } from "@/components/layout/AuthLayout";
import { AppLayout } from "@/components/layout/AppLayout";
import { MobileLayout } from "@/components/layout/MobileLayout";

import LoginPage from "@/pages/auth/LoginPage";
import ForgotPasswordPage from "@/pages/auth/ForgotPasswordPage";
import SignupPage from "@/pages/auth/SignupPage";
import EnrollPage from "@/pages/auth/EnrollPage";
import RequestSubmittedPage from "@/pages/auth/RequestSubmittedPage";
import InviteAcceptancePage from "@/pages/auth/InviteAcceptancePage";
import PendingAccountPage from "@/pages/auth/PendingAccountPage";
import NotFoundPage from "@/pages/shared/NotFoundPage";
import AccessDeniedPage from "@/pages/shared/AccessDeniedPage";
import NotificationsPage from "@/pages/shared/NotificationsPage";

import AdminDashboardPage from "@/pages/admin/AdminDashboardPage";
import AdminStudentsPage from "@/pages/admin/AdminStudentsPage";
import AdminTeachersPage from "@/pages/admin/AdminTeachersPage";
import AdminFeesPage from "@/pages/admin/AdminFeesPage";
import AdminResultsPage from "@/pages/admin/AdminResultsPage";
import AdminAnnouncementsPage from "@/pages/admin/AdminAnnouncementsPage";
import InvitationManagementPage from "@/pages/admin/InvitationManagementPage";
import PendingApprovalsPage from "@/pages/admin/PendingApprovalsPage";
import SchoolManagementPage from "@/pages/admin/SchoolManagementPage";

import TeacherDashboardPage from "@/pages/teacher/TeacherDashboardPage";
import TeacherAttendancePage from "@/pages/teacher/TeacherAttendancePage";
import TeacherGradesPage from "@/pages/teacher/TeacherGradesPage";
import TeacherSchedulePage from "@/pages/teacher/TeacherSchedulePage";

import ParentDashboardPage from "@/pages/parent/ParentDashboardPage";
import ParentFeesPage from "@/pages/parent/ParentFeesPage";
import ParentAcademicsPage from "@/pages/parent/ParentAcademicsPage";

import StudentDashboardPage from "@/pages/student/StudentDashboardPage";
import StudentAcademicsPage from "@/pages/student/StudentAcademicsPage";

function HomeRedirect() {
  const { user, token, status } = useAuth();
  if (!token || !user) return <Navigate to="/login" replace />;
  if (status === "pending") return <Navigate to="/pending-account" replace />;
  return <Navigate to={homePathForRole(user.role)} replace />;
}

/** Notifications are shared by every role and render inside that role's shell. */
function RoleLayout() {
  const { role } = useAuth();
  if (role === "super_admin" || role === "school_admin" || role === "admin") return <AppLayout />;
  return <MobileLayout />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />

      {/* Public auth */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/enroll" element={<EnrollPage />} />
        <Route path="/enroll/submitted" element={<RequestSubmittedPage />} />
        <Route path="/invite/:token" element={<InviteAcceptancePage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Route>

      <Route path="/pending-account" element={<PendingAccountPage />} />

      <Route path="/access-denied" element={<AccessDeniedPage />} />

      {/* Shared notifications — any signed-in role */}
      <Route
        element={
          <ProtectedRoute>
            <RoleLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/notifications" element={<NotificationsPage />} />
      </Route>

      {/* Admin — Super Admin, School Admin, Admin */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={["super_admin", "school_admin", "admin"]}>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/admin/dashboard" replace />} />
        <Route path="dashboard" element={<AdminDashboardPage />} />
        <Route path="students" element={<AdminStudentsPage />} />
        <Route path="teachers" element={<AdminTeachersPage />} />
        <Route path="classes" element={<Navigate to="/admin/teachers" replace />} />
        <Route path="fees" element={<AdminFeesPage />} />
        <Route path="results" element={<AdminResultsPage />} />
        <Route path="timetable" element={<Navigate to="/admin/results" replace />} />
        <Route path="announcements" element={<AdminAnnouncementsPage />} />
        <Route path="schools" element={<SchoolManagementPage />} />
        <Route path="invitations" element={<InvitationManagementPage />} />
        <Route path="approvals" element={<PendingApprovalsPage />} />
      </Route>

      {/* Teacher */}
      <Route
        path="/teacher"
        element={
          <ProtectedRoute allowedRoles={["teacher"]}>
            <MobileLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/teacher/dashboard" replace />} />
        <Route path="dashboard" element={<TeacherDashboardPage />} />
        <Route path="attendance" element={<TeacherAttendancePage />} />
        <Route path="grades" element={<TeacherGradesPage />} />
        <Route path="schedule" element={<TeacherSchedulePage />} />
      </Route>

      {/* Parent */}
      <Route
        path="/parent"
        element={
          <ProtectedRoute allowedRoles={["parent"]}>
            <ParentChildProvider>
              <MobileLayout />
            </ParentChildProvider>
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/parent/dashboard" replace />} />
        <Route path="dashboard" element={<ParentDashboardPage />} />
        <Route path="fees" element={<ParentFeesPage />} />
        <Route path="academics" element={<ParentAcademicsPage />} />
        <Route path="results" element={<Navigate to="/parent/academics?tab=results" replace />} />
      </Route>

      {/* Student */}
      <Route
        path="/student"
        element={
          <ProtectedRoute allowedRoles={["student"]}>
            <MobileLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/student/dashboard" replace />} />
        <Route path="dashboard" element={<StudentDashboardPage />} />
        <Route path="academics" element={<StudentAcademicsPage />} />
      </Route>

      <Route path="/404" element={<NotFoundPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

/** Re-exported for callers that want a layout-only outlet. */
export function RoutedOutlet() {
  return <Outlet />;
}
