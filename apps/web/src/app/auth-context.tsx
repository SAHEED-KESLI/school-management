import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { loginRequest } from "@/api/auth";
import { initialsOf } from "@/lib/utils";
import {
  clearAuthTokens,
  getAccessToken,
  setAuthFailureHandler,
  setAuthTokens,
} from "@/api/client";
import type { AuthUser, Role } from "@/types";

export const AUTH_USER_KEY = "lighthouse.user";

export const ROLE_HOME: Record<Role, string> = {
  super_admin: "/admin/schools",
  school_admin: "/admin/dashboard",
  admin: "/admin/dashboard",
  teacher: "/teacher/dashboard",
  parent: "/parent/dashboard",
  student: "/student/dashboard",
};

export function homePathForRole(role: Role | null | undefined): string {
  return role ? ROLE_HOME[role] : "/login";
}

const VALID_ROLES: Role[] = ["super_admin", "school_admin", "admin", "teacher", "parent", "student"];

function roleLabel(role: string): string {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

/** Maps the Django user payload (snake_case, role-specific fields) to AuthUser. */
function mapBackendUser(backend: any): AuthUser {
  const role: Role =
    backend && ["super_admin", "school_admin", "admin", "teacher", "parent", "student"].includes(backend.role)
      ? backend.role
      : "student";
  const name = backend.full_name || `${backend.first_name ?? ""} ${backend.last_name ?? ""}`.trim() || backend.email;
  let subtitle = roleLabel(role);
  let teacherId: string | undefined;
  let studentId: string | undefined;
  let childIds: string[] | undefined;
  let schoolId: string | undefined;

  if (role === "teacher") {
    teacherId = backend.teacher_id != null ? String(backend.teacher_id) : undefined;
    const classTeacher = Array.isArray(backend.class_teacher_of) && backend.class_teacher_of[0]
      ? backend.class_teacher_of[0].name
      : null;
    const subjects = Array.isArray(backend.subjects) ? backend.subjects.map((s: any) => s.name).join(", ") : "";
    subtitle = classTeacher ? `Class Teacher • ${classTeacher}` : subjects ? `Teacher • ${subjects}` : `Teacher`;
  } else if (role === "parent") {
    childIds = Array.isArray(backend.child_ids) ? backend.child_ids.map(String) : undefined;
    subtitle = childIds ? `Parent • ${childIds.length} children` : "Parent";
  } else if (role === "student") {
    studentId = backend.student_id != null ? String(backend.student_id) : undefined;
    subtitle = backend.admission_no ? `Student • ${backend.admission_no}` : "Student";
  } else if (role === "school_admin" || role === "super_admin") {
    schoolId = backend.school_id != null ? String(backend.school_id) : undefined;
    subtitle = schoolId ? `${roleLabel(role)} • School ${schoolId}` : roleLabel(role);
  }

  return {
    id: String(backend.id ?? ""),
    name,
    email: backend.email ?? "",
    role,
    roleLabel: roleLabel(role),
    initials: initialsOf(name),
    subtitle,
    status: backend.status === "pending" ? "pending" : "active",
    ...(schoolId ? { schoolId } : {}),
    ...(teacherId ? { teacherId } : {}),
    ...(studentId ? { studentId } : {}),
    ...(childIds ? { childIds } : {}),
  };
}

function readStoredUser(): AuthUser | null {
  const token = getAccessToken();
  if (!token) return null;
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (
      typeof parsed.id === "string" &&
      typeof parsed.name === "string" &&
      typeof parsed.email === "string" &&
      typeof parsed.role === "string" &&
      VALID_ROLES.includes(parsed.role as Role)
    ) {
      return { ...parsed, status: parsed.status === "pending" ? "pending" : "active" } as AuthUser;
    }
  } catch {
    // Ignore corrupt storage and require a fresh sign-in.
  }
  return null;
}

interface AuthContextValue {
  user: AuthUser | null;
  role: Role | null;
  status: "active" | "pending";
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  /** Replace the current session with an already-issued token pair (invite flow). */
  establishSession: (tokens: { access: string; refresh?: string }, backendUser: unknown) => AuthUser;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(() => readStoredUser());
  const [token, setToken] = useState<string | null>(() => (readStoredUser() ? getAccessToken() : null));

  const logout = useCallback(() => {
    clearAuthTokens();
    localStorage.removeItem(AUTH_USER_KEY);
    setUser(null);
    setToken(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const response = await loginRequest({ email, password });
    const user = mapBackendUser(response.user);
    setAuthTokens({ access: response.access, refresh: response.refresh });
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    setToken(response.access);
    setUser(user);
    return user;
  }, []);

  const establishSession = useCallback(
    (tokens: { access: string; refresh?: string }, backendUser: unknown) => {
      const user = mapBackendUser(backendUser);
      setAuthTokens({ access: tokens.access, refresh: tokens.refresh });
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
      setToken(tokens.access);
      setUser(user);
      return user;
    },
    [],
  );

  // When a refresh attempt fails inside `client.ts`, clear the session.
  useEffect(() => {
    setAuthFailureHandler(() => {
      localStorage.removeItem(AUTH_USER_KEY);
      setUser(null);
      setToken(null);
    });
    return () => setAuthFailureHandler(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      role: user?.role ?? null,
      status: user?.status ?? "active",
      token,
      isAuthenticated: Boolean(user && token),
      login,
      establishSession,
      logout,
    }),
    [user, token, login, establishSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>.");
  return context;
}
