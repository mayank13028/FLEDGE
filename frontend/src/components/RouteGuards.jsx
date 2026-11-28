import { Navigate, Outlet } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { roleHome, useAuth } from "../context/AuthContext";
import { api } from "../lib/api";
import { PageSkeleton } from "./PageSkeleton";

export function RequireAuth({ children }) {
  const { user, isLoading, sessionExpired } = useAuth();
  if (isLoading) return <PageSkeleton />;
  if (!user) return <Navigate to="/login" replace state={{ sessionExpired }} />;
  if (!user.is_verified) return <Navigate to="/verify-email" replace />;
  return children ?? <Outlet />;
}

export function RequireRole({ roles, children }) {
  const { user, isLoading, sessionExpired } = useAuth();
  if (isLoading) return <PageSkeleton />;
  if (!user) return <Navigate to="/login" replace state={{ sessionExpired }} />;
  if (!user.is_verified) return <Navigate to="/verify-email" replace />;
  if (!roles.includes(user.role)) return <Navigate to={roleHome(user.role)} replace />;
  return children ?? <Outlet />;
}

export function RequireApprovedInvestor({ children }) {
  const { user } = useAuth();
  const statusQuery = useQuery({
    queryKey: ["investor", "verification-gate", user?.id],
    enabled: user?.role === "investor",
    staleTime: 30_000,
    queryFn: async () => {
      const res = await api.get("/investor/profile");
      if (res.error) {
        if (res.error.code === "NOT_FOUND") return { verification_status: "pending" };
        throw res.error;
      }
      return res.data;
    },
  });

  if (statusQuery.isLoading) return <PageSkeleton />;
  const verStatus = statusQuery.data?.verification_status;
  if (verStatus && verStatus !== "approved") {
    return (
      <Navigate
        to="/investor/onboarding"
        replace
        state={{ verificationRequired: true, status: verStatus }}
      />
    );
  }
  return children ?? <Outlet />;
}

export function GuestOnly({ children }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <PageSkeleton />;
  if (user && user.is_verified) return <Navigate to={roleHome(user.role)} replace />;
  return children ?? <Outlet />;
}
