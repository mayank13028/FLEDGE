import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, EmptyState, Skeleton } from "../../components/ui";
import { StatusBadge } from "../../components/domain";

const TABS = ["all", "pending", "accepted", "declined"];

export default function InvestorInterestsPage() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState("all");
  const abortRef = useRef(null);

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    api.get(`/investor/interests?page=${page}&limit=20`)
      .then(({ data, meta: m, error: e }) => {
        if (ctrl.signal.aborted) return;
        if (e) { setError(e.message || "Failed to load interests."); return; }
        setItems(data ?? []);
        setMeta(m);
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, [page]);

  const visible = tab === "all" ? items : items.filter(i => i.status === tab);

  return (
    <main className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">My Interests</h1>

      <div className="flex gap-1 mb-6 border-b border-border-soft" role="tablist">
        {TABS.map(t => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              tab === t ? "border-primary text-primary" : "border-transparent text-text-muted hover:text-text"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-risk-text mb-4">{error}</p>}

      {loading ? (
        <ul className="space-y-3">
          {[...Array(5)].map((_, i) => (
            <li key={i} className="rounded-lg border border-border-soft p-4">
              <Skeleton className="h-5 w-48 mb-2" />
              <Skeleton className="h-4 w-32" />
            </li>
          ))}
        </ul>
      ) : visible.length === 0 ? (
        <EmptyState
          title={tab === "all" ? "No interests yet" : `No ${tab} interests`}
          message={tab === "all" ? "Interests you express on startups will appear here." : `You have no ${tab} interests on this page.`}
        />
      ) : (
        <>
          <ul className="space-y-3">
            {visible.map(item => (
              <li key={item.id} className="rounded-lg border border-border-soft bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                  <Link
                    to={`/startups/${item.startup_id}`}
                    className="text-sm font-medium text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                  >
                    View Startup #{item.startup_id}
                  </Link>
                  <StatusBadge status={item.status} />
                </div>
                {item.message ? (
                  <p className="text-sm text-text mb-2 line-clamp-2">{item.message}</p>
                ) : (
                  <p className="text-sm text-text-muted mb-2 italic">No message sent.</p>
                )}
                <div className="flex flex-wrap gap-4 text-xs text-text-muted">
                  <span>Sent {formatDate(item.created_at)}</span>
                  {item.responded_at && <span>Responded {formatDate(item.responded_at)}</span>}
                </div>
              </li>
            ))}
          </ul>

          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between mt-6">
              <Button variant="secondary" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
              <span className="text-sm text-text-muted">Page {meta.page} of {meta.totalPages}</span>
              <Button variant="secondary" size="sm" onClick={() => setPage(p => p + 1)} disabled={page >= meta.totalPages}>Next</Button>
            </div>
          )}
        </>
      )}
    </main>
  );
}
