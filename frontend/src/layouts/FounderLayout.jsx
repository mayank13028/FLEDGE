import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { Logo } from "../components/Logo";
import { NotificationBell } from "../components/domain";

export default function FounderLayout() {
  const { logout } = useAuth();
  return (
    <div className="workspace workspace-founder min-h-screen bg-surface-muted text-text flex flex-col">
      <nav aria-label="Founder navigation" className="workspace-nav">
        <Link to="/" className="inline-flex items-center min-h-[44px] mr-2 rounded-md">
          <Logo size={36} />
        </Link>
        <div className="workspace-links">
          <NavLink to="/founder/dashboard" className="text-sm hover:text-primary py-1">Dashboard</NavLink>
          <NavLink to="/founder/profile" className="text-sm hover:text-primary py-1">Profile</NavLink>
          <NavLink to="/founder/ai-evaluation" className="text-sm hover:text-primary py-1">AI Evaluation</NavLink>
          <NavLink to="/founder/interests" className="text-sm hover:text-primary py-1">Interests</NavLink>
          <NavLink to="/founder/connections" className="text-sm hover:text-primary py-1">Connections</NavLink>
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
