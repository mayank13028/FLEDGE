import { lazy, Suspense } from "react";
import { createBrowserRouter, Navigate } from "react-router-dom";
import { PageSkeleton } from "./components/PageSkeleton";
import { GuestOnly, RequireApprovedInvestor, RequireAuth, RequireRole } from "./components/RouteGuards";
import { useAuth } from "./context/AuthContext";
import PublicLayout from "./layouts/PublicLayout";
import FounderLayout from "./layouts/FounderLayout";
import InvestorLayout from "./layouts/InvestorLayout";
import AdminLayout from "./layouts/AdminLayout";

const wrap = (mod) => (
  <Suspense fallback={<PageSkeleton />}>{mod}</Suspense>
);

function RoleLayout() {
  const { user } = useAuth();
  if (user?.role === "founder") return <FounderLayout />;
  if (user?.role === "investor") return <InvestorLayout />;
  if (user?.role === "admin") return <AdminLayout />;
  return <PublicLayout />;
}

// Public / auth pages
const LandingPage           = lazy(() => import("./pages/public/LandingPage"));
const LoginPage             = lazy(() => import("./pages/public/LoginPage"));
const SignupPage             = lazy(() => import("./pages/public/SignupPage"));
const VerifyEmailPage       = lazy(() => import("./pages/public/VerifyEmailPage"));
const ForgotPasswordPage    = lazy(() => import("./pages/public/ForgotPasswordPage"));
const ResetPasswordPage     = lazy(() => import("./pages/public/ResetPasswordPage"));
const NotFoundPage          = lazy(() => import("./pages/public/NotFoundPage"));

// Shared
const NotificationsPage     = lazy(() => import("./pages/shared/NotificationsPage"));
const SettingsPage          = lazy(() => import("./pages/shared/SettingsPage"));

// Founder
const FounderDashboardPage   = lazy(() => import("./pages/founder/FounderDashboardPage"));
const FounderProfilePage     = lazy(() => import("./pages/founder/FounderProfilePage"));
const AiEvaluationPage       = lazy(() => import("./pages/founder/AiEvaluationPage"));
const FounderInterestsPage   = lazy(() => import("./pages/founder/FounderInterestsPage"));
const FounderConnectionsPage = lazy(() => import("./pages/founder/FounderConnectionsPage"));

// Investor
const InvestorOnboardingPage  = lazy(() => import("./pages/investor/InvestorOnboardingPage"));
const InvestorDashboardPage   = lazy(() => import("./pages/investor/InvestorDashboardPage"));
const StartupDiscoveryPage    = lazy(() => import("./pages/investor/StartupDiscoveryPage"));
const StartupDetailPage       = lazy(() => import("./pages/investor/StartupDetailPage"));
const SavedStartupsPage       = lazy(() => import("./pages/investor/SavedStartupsPage"));
const InvestorInterestsPage   = lazy(() => import("./pages/investor/InvestorInterestsPage"));
const InvestorConnectionsPage = lazy(() => import("./pages/investor/InvestorConnectionsPage"));
const SubscriptionPage        = lazy(() => import("./pages/investor/SubscriptionPage"));

// Admin
const AdminOverviewPage      = lazy(() => import("./pages/admin/AdminOverviewPage"));
const AdminInvestorsPage     = lazy(() => import("./pages/admin/AdminInvestorsPage"));
const AdminStartupsPage      = lazy(() => import("./pages/admin/AdminStartupsPage"));
const AdminUsersPage         = lazy(() => import("./pages/admin/AdminUsersPage"));
const AdminSubscriptionsPage = lazy(() => import("./pages/admin/AdminSubscriptionsPage"));
const AdminReportsPage       = lazy(() => import("./pages/admin/AdminReportsPage"));
const AdminSettingsPage      = lazy(() => import("./pages/admin/AdminSettingsPage"));

export const router = createBrowserRouter([
  {
    path: "/",
    element: <PublicLayout />,
    children: [
      { index: true, element: wrap(<LandingPage />) },
      { path: "login",           element: <GuestOnly>{wrap(<LoginPage />)}</GuestOnly> },
      { path: "signup",          element: <GuestOnly>{wrap(<SignupPage />)}</GuestOnly> },
      { path: "verify-email",    element: <GuestOnly>{wrap(<VerifyEmailPage />)}</GuestOnly> },
      { path: "forgot-password", element: <GuestOnly>{wrap(<ForgotPasswordPage />)}</GuestOnly> },
      { path: "reset-password",  element: <GuestOnly>{wrap(<ResetPasswordPage />)}</GuestOnly> },
      { path: "*",               element: wrap(<NotFoundPage />) },
    ],
  },
  {
    element: <RequireAuth><RoleLayout /></RequireAuth>,
    children: [
      { path: "/notifications", element: wrap(<NotificationsPage />) },
      { path: "/settings",      element: wrap(<SettingsPage />) },
    ],
  },
  {
    path: "/founder",
    element: <RequireRole roles={["founder"]}><FounderLayout /></RequireRole>,
    children: [
      { index: true, element: <Navigate to="/founder/dashboard" replace /> },
      { path: "dashboard",     element: wrap(<FounderDashboardPage />) },
      { path: "profile",       element: wrap(<FounderProfilePage />) },
      { path: "ai-evaluation", element: wrap(<AiEvaluationPage />) },
      { path: "interests",     element: wrap(<FounderInterestsPage />) },
      { path: "connections",   element: wrap(<FounderConnectionsPage />) },
    ],
  },
  {
    path: "/investor",
    element: <RequireRole roles={["investor"]}><InvestorLayout /></RequireRole>,
    children: [
      { index: true, element: <Navigate to="/investor/dashboard" replace /> },
      { path: "onboarding",   element: wrap(<InvestorOnboardingPage />) },
      { path: "dashboard",    element: wrap(<InvestorDashboardPage />) },
      { path: "saved",        element: wrap(<SavedStartupsPage />) },
      { path: "interests",    element: wrap(<InvestorInterestsPage />) },
      { path: "connections",  element: wrap(<InvestorConnectionsPage />) },
      { path: "subscription", element: wrap(<SubscriptionPage />) },
    ],
  },
  {
    path: "/startups",
    element: (
      <RequireRole roles={["investor"]}>
        <RequireApprovedInvestor>
          <InvestorLayout />
        </RequireApprovedInvestor>
      </RequireRole>
    ),
    children: [
      { index: true, element: wrap(<StartupDiscoveryPage />) },
      { path: ":id",          element: wrap(<StartupDetailPage />) },
    ],
  },
  {
    path: "/admin",
    element: <RequireRole roles={["admin"]}><AdminLayout /></RequireRole>,
    children: [
      { index: true, element: wrap(<AdminOverviewPage />) },
      { path: "investors",     element: wrap(<AdminInvestorsPage />) },
      { path: "startups",      element: wrap(<AdminStartupsPage />) },
      { path: "users",         element: wrap(<AdminUsersPage />) },
      { path: "subscriptions", element: wrap(<AdminSubscriptionsPage />) },
      { path: "reports",       element: wrap(<AdminReportsPage />) },
      { path: "settings",      element: wrap(<AdminSettingsPage />) },
    ],
  },
]);
