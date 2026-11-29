import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { Logo } from "../components/Logo";
import { NotificationBell } from "../components/domain";

const NAV_GROUPS = [
  {
    label: "Operations",
    items: [
      { to: "/admin", label: "Overview", end: true },
      { to: "/admin/investors", label: "Investors" },
      { to: "/admin/startups", label: "Startups" },
      { to: "/admin/reports", label: "Reports" },
    ],
  },
  {
    label: "Platform",
    items: [
      { to: "/admin/users", label: "Users" },
      { to: "/admin/subscriptions", label: "Subscriptions" },
      { to: "/admin/settings", label: "Settings" },
    ],
  },
];

export default function AdminLayout() {
  const { logout } = useAuth();

  return (
    <div className="workspace workspace-admin min-h-screen bg-surface-muted text-text flex flex-col">
      <header className="border-b border-border bg-surface">
        <nav
          aria-label="Admin navigation"
          className="max-w-6xl mx-auto flex flex-wrap items-center gap-x-6 gap-y-2 px-4 sm:px-6 py-3"
        >
          <Link to="/admin" className="inline-flex items-center gap-2 min-h-[44px] shrink-0 rounded-md">
            <Logo size={36} />
            <span className="text-xs font-medium text-text-muted border border-border rounded px-1.5 py-0.5">
              Admin
            </span>
          </Link>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 flex-1">
            {NAV_GROUPS.map((group) => (
              <div key={group.label} className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  {group.label}
                </span>
                <div className="flex flex-wrap items-center gap-x-1">
                  {group.items.map((item) => (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.end}
                      className={({ isActive }) =>
                        `px-2.5 py-1.5 rounded-md text-sm font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          isActive
                            ? "bg-primary-tint text-primary"
                            : "text-text hover:text-primary hover:bg-surface-muted"
                        }`
                      }
                    >
                      {item.label}
                    </NavLink>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="ml-auto flex items-center gap-2 shrink-0">
            <NotificationBell />
            <Link
              to="/settings"
              className="px-2.5 py-1.5 text-sm font-medium text-text hover:text-primary rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              Account
            </Link>
            <button
              type="button"
              onClick={logout}
              className="text-sm font-medium text-risk-text hover:underline min-h-[44px] px-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md"
            >
              Logout
            </button>
          </div>
        </nav>
      </header>
      <main className="flex-1">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </main>
    </div>
  );
}
