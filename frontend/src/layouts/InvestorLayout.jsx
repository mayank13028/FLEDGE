import { useEffect } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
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
    <div className="min-h-screen bg-surface text-text flex flex-col">
      <nav aria-label="Investor navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 sm:px-6 py-3 border-b border-border">
        <Link to="/" className="inline-flex items-center min-h-[44px] mr-2 rounded-md">
          <Logo size={36} />
        </Link>
        <Link to="/investor/dashboard" className="text-sm hover:text-primary py-1">Dashboard</Link>
        <Link to="/startups" className="text-sm hover:text-primary py-1">Discover</Link>
        <Link to="/investor/saved" className="text-sm hover:text-primary py-1">Saved</Link>
        <Link to="/investor/interests" className="text-sm hover:text-primary py-1">Interests</Link>
        <Link to="/investor/connections" className="text-sm hover:text-primary py-1">Connections</Link>
        <Link to="/investor/subscription" className="text-sm hover:text-primary py-1">Subscription</Link>
        <div className="ml-auto flex items-center gap-3">
          <NotificationBell />
          <Link to="/settings" className="text-sm hover:text-primary py-1">Settings</Link>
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
