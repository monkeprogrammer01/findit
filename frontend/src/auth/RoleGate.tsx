import { Navigate, Outlet } from "react-router-dom";
import { homePath, type Role } from "./types";
import { useAuth } from "./AuthProvider";

export function RoleGate({ allow }: { allow: Role[] }) {
  const { user } = useAuth();
  if (!user || !allow.includes(user.role)) {
    return <Navigate to={user ? homePath(user.role) : "/"} replace />;
  }
  return <Outlet />;
}
