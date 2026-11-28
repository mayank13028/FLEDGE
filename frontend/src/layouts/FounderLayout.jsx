import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { Logo } from "../components/Logo";
import { NotificationBell } from "../components/domain";

export default function FounderLayout() {
  const { logout } = useAuth();
  return (
    <div className="min-h-screen bg-surface text-text flex flex-col">
      <nav aria-label="Founder navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 sm:px-6 py-3 border-b border-border">
        <Link to="/" className="inline-flex items-center min-h-[44px] mr-2 rounded-md">
          <Logo size={36} />
        </Link>
        <Link to="/founder/dashboard" className="text-sm hover:text-primary py-1">Dashboard</Link>
        <Link to="/founder/profile" className="text-sm hover:text-primary py-1">Profile</Link>
        <Link to="/founder/ai-evaluation" className="text-sm hover:text-primary py-1">AI Evaluation</Link>
        <Link to="/founder/interests" className="text-sm hover:text-primary py-1">Interests</Link>
        <Link to="/founder/connections" className="text-sm hover:text-primary py-1">Connections</Link>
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
