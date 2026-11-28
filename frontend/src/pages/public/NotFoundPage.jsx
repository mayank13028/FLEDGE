import { Link } from "react-router-dom";
import { roleHome, useAuth } from "../../context/AuthContext";
import { Feather } from "lucide-react";
import { Card } from "../../components/ui";

export default function NotFoundPage() {
  const { user, isAuthenticated } = useAuth();
  const homePath = isAuthenticated && user?.role ? roleHome(user.role) : "/";

  return (
    <main className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <Card className="max-w-md w-full p-8 text-center flex flex-col items-center gap-4">
        <Feather size={64} strokeWidth={1.25} className="-rotate-12 text-primary" aria-hidden="true" />
        <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          404
        </p>
        <h1 className="text-2xl font-semibold text-text">A feather lost its way.</h1>
        <p className="text-sm text-text-muted">
          We couldn’t find the page at this address.
        </p>
        <Link to={homePath} className="inline-flex min-h-[44px] items-center rounded-md bg-primary px-5 font-medium text-white">
          {isAuthenticated ? "Back to dashboard" : "Back to home"}
        </Link>
      </Card>
    </main>
  );
}
