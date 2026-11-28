import { Link, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function FounderLayout() {
  const { logout } = useAuth();
  return (
    <div className="min-h-screen bg-surface text-text flex flex-col">
      <nav className="flex items-center gap-6 px-6 py-4 border-b border-border">
        <Link to="/" className="text-lg font-semibold text-primary mr-4">Fledge</Link>
        <Link to="/founder/dashboard" className="text-sm hover:text-primary">Dashboard</Link>
        <Link to="/founder/profile" className="text-sm hover:text-primary">Profile</Link>
        <Link to="/founder/ai-evaluation" className="text-sm hover:text-primary">AI Evaluation</Link>
        <Link to="/founder/interests" className="text-sm hover:text-primary">Interests</Link>
        <Link to="/founder/connections" className="text-sm hover:text-primary">Connections</Link>
        <Link to="/notifications" className="text-sm hover:text-primary">Notifications</Link>
        <button onClick={logout} className="ml-auto text-sm text-risk-text hover:underline">Logout</button>
      </nav>
      <main className="flex-1"><Outlet /></main>
    </div>
  );
}
