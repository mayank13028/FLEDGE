import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { formatNumber } from "../../lib/format";
import { Card, Skeleton } from "../../components/ui";

export default function AdminOverviewPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    api.get("/admin/stats").then(({ data, error: e }) => {
      if (ctrl.signal.aborted) return;
      if (e) { setError(e.message || "Failed to load stats."); return; }
      setStats(data);
    }).finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, []);

  const statCards = stats ? [
    { label: "Founders", value: stats.founders, to: "/admin/users" },
    { label: "Investors", value: stats.investors, to: "/admin/investors" },
    { label: "Active Subscriptions", value: stats.active_subscriptions, to: "/admin/subscriptions" },
    { label: "Connections", value: stats.connections, to: null },
  ] : [];

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">Platform Overview</h1>

      {error && <p className="text-sm text-risk-text mb-4">{error}</p>}

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-lg" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 mb-10">
          {statCards.map(({ label, value, to }) => (
            <Card key={label} className="text-center">
              <p className="text-3xl font-bold text-ink mb-1">{formatNumber(value) ?? "—"}</p>
              <p className="text-xs text-text-muted">{label}</p>
              {to && (
                <Link to={to} className="text-xs text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded mt-2 inline-block">
                  View →
                </Link>
              )}
            </Card>
          ))}
        </div>
      )}

      <h2 className="text-lg font-semibold text-text mb-3">Admin areas</h2>
      <nav className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { label: "Investors", to: "/admin/investors" },
          { label: "Startups", to: "/admin/startups" },
          { label: "Users", to: "/admin/users" },
          { label: "Subscriptions & Payments", to: "/admin/subscriptions" },
          { label: "Reports", to: "/admin/reports" },
          { label: "Settings & Audit", to: "/admin/settings" },
        ].map(({ label, to }) => (
          <Link
            key={to}
            to={to}
            className="block rounded-lg border border-border-soft bg-surface px-4 py-3 text-sm font-medium text-text hover:border-border hover:bg-surface-muted transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {label}
          </Link>
        ))}
      </nav>
    </main>
  );
}
