import { useEffect } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { setInvestorNotVerifiedHandler } from "../lib/api";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { Logo } from "../components/Logo";
import { NotificationBell } from "../components/domain";

export default function InvestorLayout() {
  const { logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    setInvestorNotVerifiedHandler(() => {
      navigate("/investor/onboarding", {
        replace: true,
        state: { verificationRequired: true },
      });
    });
    return () => setInvestorNotVerifiedHandler(null);
  }, [navigate]);

  return (
    <div className="workspace workspace-investor min-h-screen bg-surface-muted text-text flex flex-col">
      <nav aria-label="Investor navigation" className="workspace-nav">
        <Link to="/" className="inline-flex items-center min-h-[44px] mr-2 rounded-md">
          <Logo size={36} />
        </Link>
        <div className="workspace-links">
          <NavLink to="/investor/dashboard" className="text-sm hover:text-primary py-1">Dashboard</NavLink>
          <NavLink to="/startups" className="text-sm hover:text-primary py-1">Discover</NavLink>
          <NavLink to="/investor/saved" className="text-sm hover:text-primary py-1">Saved</NavLink>
          <NavLink to="/investor/interests" className="text-sm hover:text-primary py-1">Interests</NavLink>
          <NavLink to="/investor/connections" className="text-sm hover:text-primary py-1">Connections</NavLink>
          <NavLink to="/investor/subscription" className="text-sm hover:text-primary py-1">Subscription</NavLink>
        </div>
        <div className="workspace-account">
          <NotificationBell />
          <NavLink to="/settings" className="text-sm hover:text-primary py-1">Settings</NavLink>
          <button type="button" onClick={logout} className="text-sm text-risk-text hover:underline min-h-[44px] px-1">
            Logout
          </button>
        </div>
      </nav>
      <main className="flex-1">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}
