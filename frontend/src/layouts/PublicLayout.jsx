import { Suspense } from "react";
import { Link, Outlet } from "react-router-dom";
import { roleHome, useAuth } from "../context/AuthContext";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { Logo } from "../components/Logo";
import { NotificationBell } from "../components/domain";

export default function PublicLayout() {
  const { isAuthenticated, user } = useAuth();

  return (
    <div className="min-h-screen bg-surface text-text flex flex-col">
      <header className="border-b border-white/20 bg-navy text-white">
        <nav
          aria-label="Primary"
          className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3"
        >
          <Link
            to="/"
            className="inline-flex items-center min-h-[44px] rounded-md focus-visible:outline-white"
          >
            <Logo size={36} reversed />
          </Link>
          <div className="flex items-center gap-2 sm:gap-4">
            {isAuthenticated ? (
              <>
                <Link
                  to={roleHome(user?.role)}
                  className="inline-flex items-center justify-center min-h-[44px] px-3 text-sm font-medium text-white hover:text-premium rounded-md focus-visible:outline-white"
                >
                  Dashboard
                </Link>
                <Link
                  to="/settings"
                  className="inline-flex items-center justify-center min-h-[44px] px-3 text-sm font-medium text-white hover:text-premium rounded-md focus-visible:outline-white"
                >
                  Settings
                </Link>
                <NotificationBell />
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="inline-flex items-center justify-center min-h-[44px] px-3 text-sm font-medium text-white hover:text-premium rounded-md focus-visible:outline-white"
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className="inline-flex items-center justify-center min-h-[44px] px-4 text-sm font-medium rounded-md border border-white/20 text-white hover:bg-white/10 transition-colors focus-visible:outline-white"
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
          <Suspense fallback={<div className="public-loader" role="status"><i aria-hidden="true" /><span className="sr-only">Loading page</span></div>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </div>
    </div>
  );
}
