import { useEffect } from "react";
import { Link, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { setInvestorNotVerifiedHandler } from "../lib/api";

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
      <nav className="flex items-center gap-6 px-6 py-4 border-b border-border">
        <Link to="/" className="text-lg font-semibold text-primary mr-4">Fledge</Link>
        <Link to="/investor/dashboard" className="text-sm hover:text-primary">Dashboard</Link>
        <Link to="/startups" className="text-sm hover:text-primary">Discover</Link>
        <Link to="/investor/saved" className="text-sm hover:text-primary">Saved</Link>
        <Link to="/investor/interests" className="text-sm hover:text-primary">Interests</Link>
        <Link to="/investor/connections" className="text-sm hover:text-primary">Connections</Link>
        <Link to="/investor/subscription" className="text-sm hover:text-primary">Subscription</Link>
        <Link to="/notifications" className="text-sm hover:text-primary">Notifications</Link>
        <button onClick={logout} className="ml-auto text-sm text-risk-text hover:underline">Logout</button>
      </nav>
      <main className="flex-1"><Outlet /></main>
    </div>
  );
}
