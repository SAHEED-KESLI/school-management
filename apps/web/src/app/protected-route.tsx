import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./auth-context";
import type { Role } from "@/types";

interface ProtectedRouteProps {
  allowedRoles?: Role[];
  children: ReactNode;
}

/**
 * Route guard:
 *  - No token / no user  → /login (preserving the attempted location)
 *  - Pending account     → /pending-account
 *  - Wrong role          → /access-denied
 */
export function ProtectedRoute({ allowedRoles, children }: ProtectedRouteProps) {
  const { user, token, status } = useAuth();
  const location = useLocation();

  if (!token || !user) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
  }

  if (status === "pending") {
    return <Navigate to="/pending-account" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to="/access-denied" replace />;
  }

  return <>{children}</>;
}
