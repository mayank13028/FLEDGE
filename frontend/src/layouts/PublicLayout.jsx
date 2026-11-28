import { Link, Outlet } from "react-router-dom";
import { roleHome, useAuth } from "../context/AuthContext";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { Logo } from "../components/Logo";
import { NotificationBell } from "../components/domain";

export default function PublicLayout() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div className="min-h-screen bg-surface text-text flex flex-col">
      <header className="border-b border-border bg-surface">
        <nav
          aria-label="Primary"
          className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3"
        >
          <Link
            to="/"
            className="inline-flex items-center min-h-[44px] rounded-md"
          >
            <Logo size={36} />
          </Link>
          <div className="flex items-center gap-2 sm:gap-4">
            {isAuthenticated ? (
              <>
                <Link
                  to={roleHome(user?.role)}
                  className="inline-flex items-center justify-center min-h-[44px] px-3 text-sm font-medium text-text hover:text-primary rounded-md"
                >
                  Dashboard
                </Link>
                <Link
                  to="/settings"
                  className="inline-flex items-center justify-center min-h-[44px] px-3 text-sm font-medium text-text hover:text-primary rounded-md"
                >
                  Settings
                </Link>
                <NotificationBell />
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center min-h-[44px] px-3 text-sm font-medium text-text hover:text-primary rounded-md"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center min-h-[44px] px-4 text-sm font-medium rounded-md bg-primary text-white hover:bg-primary-dark"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </nav>
      </header>
      <div className="flex-1">
        <ErrorBoundary>
          <Outlet />
        </ErrorBoundary>
      </div>
    </div>
  );
}
