import { Navigate, Outlet } from "react-router-dom";
import { roleHome, useAuth } from "../context/AuthContext";
import { PageSkeleton } from "./PageSkeleton";

export function RequireAuth() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageSkeleton />;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.is_verified) return <Navigate to="/verify-email" replace />;
  return <Outlet />;
}

export function RequireRole({ roles }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageSkeleton />;
  if (!user) return <Navigate to="/login" replace />;
  if (!roles.includes(user.role)) return <Navigate to={roleHome(user.role)} replace />;
  return <Outlet />;
}

export function GuestOnly() {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageSkeleton />;
  if (user && user.is_verified) return <Navigate to={roleHome(user.role)} replace />;
  return <Outlet />;
}
