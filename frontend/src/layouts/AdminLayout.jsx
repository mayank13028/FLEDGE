import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { NotificationBell } from "../components/domain";

export default function AdminLayout() {
  const { logout } = useAuth();
  return (
    <div className="min-h-screen bg-surface text-text flex flex-col">
      <nav aria-label="Admin navigation" className="flex flex-wrap items-center gap-x-5 gap-y-2 px-4 sm:px-6 py-3 border-b border-border">
        <Link to="/" className="text-lg font-semibold text-primary mr-2 py-1">Fledge Admin</Link>
        <Link to="/admin" className="text-sm hover:text-primary py-1">Overview</Link>
        <Link to="/admin/investors" className="text-sm hover:text-primary py-1">Investors</Link>
        <Link to="/admin/startups" className="text-sm hover:text-primary py-1">Startups</Link>
        <Link to="/admin/users" className="text-sm hover:text-primary py-1">Users</Link>
        <Link to="/admin/subscriptions" className="text-sm hover:text-primary py-1">Subscriptions</Link>
        <Link to="/admin/reports" className="text-sm hover:text-primary py-1">Reports</Link>
        <Link to="/admin/settings" className="text-sm hover:text-primary py-1">Platform Settings</Link>
        <div className="ml-auto flex items-center gap-3">
          <NotificationBell />
          <Link to="/settings" className="text-sm hover:text-primary py-1">Account</Link>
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
