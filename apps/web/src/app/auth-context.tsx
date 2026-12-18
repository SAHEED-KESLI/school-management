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
import {
  clearAuthTokens,
  getAccessToken,
  setAuthFailureHandler,
  setAuthTokens,
} from "@/api/client";
import type { AuthUser, Role } from "@/types";

export const AUTH_USER_KEY = "lighthouse.user";

export const ROLE_HOME: Record<Role, string> = {
  admin: "/admin/dashboard",
  teacher: "/teacher/dashboard",
  parent: "/parent/dashboard",
  student: "/student/dashboard",
};

export function homePathForRole(role: Role | null | undefined): string {
  return role ? ROLE_HOME[role] : "/login";
}

const VALID_ROLES: Role[] = ["admin", "teacher", "parent", "student"];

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
      return parsed as AuthUser;
    }
  } catch {
    // Ignore corrupt storage and require a fresh sign-in.
  }
  return null;
}

interface AuthContextValue {
  user: AuthUser | null;
  role: Role | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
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
    setAuthTokens({ access: response.access, refresh: response.refresh });
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(response.user));
    setToken(response.access);
    setUser(response.user);
    return response.user;
  }, []);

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
      token,
      isAuthenticated: Boolean(user && token),
      login,
      logout,
    }),
    [user, token, login, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside <AuthProvider>.");
  return context;
}
