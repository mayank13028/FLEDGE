import { Link } from "react-router-dom";
import { roleHome, useAuth } from "../../context/AuthContext";
import { Button, Card } from "../../components/ui";

export default function NotFoundPage() {
  const { user, isAuthenticated } = useAuth();
  const homePath = isAuthenticated && user?.role ? roleHome(user.role) : "/";

  return (
    <main className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <Card className="max-w-md w-full p-8 text-center flex flex-col items-center gap-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-text-muted">
          404
        </p>
        <h1 className="text-2xl font-semibold text-text">Page not found</h1>
        <p className="text-sm text-text-muted">
          The page you requested does not exist or may have been moved.
        </p>
        <Link to={homePath}>
          <Button variant="primary">
            {isAuthenticated ? "Back to dashboard" : "Back to home"}
          </Button>
        </Link>
      </Card>
    </main>
  );
}
