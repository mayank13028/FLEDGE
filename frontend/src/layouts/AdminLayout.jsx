import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AdminLayout() {
  const { logout } = useAuth();
  return (
    <div className="min-h-screen bg-surface text-text flex flex-col">
      <nav className="flex items-center gap-6 px-6 py-4 border-b border-border">
        <Link to="/" className="text-lg font-semibold text-primary mr-4">Fledge Admin</Link>
        <Link to="/admin" className="text-sm hover:text-primary">Overview</Link>
        <Link to="/admin/investors" className="text-sm hover:text-primary">Investors</Link>
        <Link to="/admin/startups" className="text-sm hover:text-primary">Startups</Link>
        <Link to="/admin/users" className="text-sm hover:text-primary">Users</Link>
        <Link to="/admin/subscriptions" className="text-sm hover:text-primary">Subscriptions</Link>
        <Link to="/admin/reports" className="text-sm hover:text-primary">Reports</Link>
        <Link to="/admin/settings" className="text-sm hover:text-primary">Settings</Link>
        <button onClick={logout} className="ml-auto text-sm text-risk-text hover:underline">Logout</button>
      </nav>
      <main className="flex-1"><Outlet /></main>
    </div>
  );
}
