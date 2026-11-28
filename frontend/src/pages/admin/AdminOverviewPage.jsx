import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { formatNumber } from "../../lib/format";
import { Card, Skeleton } from "../../components/ui";

export default function AdminOverviewPage() {
  const statsQuery = useQuery({
    queryKey: ["admin", "stats"],
    queryFn: async () => {
      const res = await api.get("/admin/stats");
      if (res.error) throw res.error;
      return res.data;
    },
  });

  const stats = statsQuery.data;
  const statCards = stats
    ? [
        { label: "Founders", value: stats.founders, to: "/admin/users" },
        { label: "Investors", value: stats.investors, to: "/admin/investors" },
        { label: "Active Subscriptions", value: stats.active_subscriptions, to: "/admin/subscriptions" },
        { label: "Connections", value: stats.connections, to: null },
      ]
    : [];

  return (
    <main className="max-w-5xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-2xl font-semibold text-text">Platform Overview</h1>

      {statsQuery.error && (
        <Card className="p-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm text-risk-text">
            {statsQuery.error?.message || "Failed to load stats."}
          </p>
        </Card>
      )}

      {statsQuery.isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-24 rounded-lg" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {statCards.map(({ label, value, to }) => (
            <Card key={label} className="p-5 text-center flex flex-col justify-between">
              <div>
                <p className="text-3xl font-bold text-ink tabular-nums mb-1">
                  {formatNumber(value) ?? "—"}
                </p>
                <p className="text-xs text-text-muted">{label}</p>
              </div>
              {to && (
                <Link
                  to={to}
                  className="text-xs font-medium text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded mt-3 inline-block"
                >
                  View →
                </Link>
              )}
            </Card>
          ))}
        </div>
      )}

      <section aria-labelledby="admin-areas-heading">
        <h2 id="admin-areas-heading" className="text-lg font-semibold text-text mb-3">
          Admin Areas
        </h2>
        <nav className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { label: "Investor Verification", to: "/admin/investors" },
            { label: "Startup Moderation", to: "/admin/startups" },
            { label: "User Management", to: "/admin/users" },
            { label: "Subscriptions & Payments", to: "/admin/subscriptions" },
            { label: "Reports Queue", to: "/admin/reports" },
            { label: "Settings & Audit Logs", to: "/admin/settings" },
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
      </section>
    </main>
  );
}
