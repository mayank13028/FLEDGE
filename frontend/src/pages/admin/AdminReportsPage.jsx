import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, EmptyState, Modal, Skeleton, useToast } from "../../components/ui";

const RESOLUTION_OPTS = ["reviewed", "actioned", "dismissed"];

export default function AdminReportsPage() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [resolving, setResolving] = useState(null); // { id, status }
  const [submitting, setSubmitting] = useState(false);
  const { toast } = useToast();
  const abortRef = useRef(null);

  const load = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    api.get(`/admin/reports?page=${page}&limit=20`)
      .then(({ data, meta: m, error: e }) => {
        if (ctrl.signal.aborted) return;
        if (e) { setError(e.message || "Failed to load reports."); return; }
        setItems(data ?? []);
        setMeta(m);
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, [page]);

  useEffect(() => { load(); }, [load]);

  async function handleResolve() {
    if (!resolving?.status) { toast({ message: "Select a resolution.", variant: "error" }); return; }
    setSubmitting(true);
    const { error: e } = await api.post(`/admin/reports/${resolving.id}/resolve`, { status: resolving.status });
    setSubmitting(false);
    if (e) { toast({ message: e.message || "Failed to resolve.", variant: "error" }); return; }
    toast({ message: "Report resolved.", variant: "success" });
    setResolving(null);
    load();
  }

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">Reports</h1>

      {error && <p className="text-sm text-risk-text mb-4">{error}</p>}

      {loading ? (
        <ul className="space-y-3">
          {[...Array(5)].map((_, i) => <li key={i} className="border border-border-soft rounded-lg p-4"><Skeleton className="h-5 w-64 mb-2" /><Skeleton className="h-4 w-32" /></li>)}
        </ul>
      ) : items.length === 0 ? (
        <EmptyState title="No reports" />
      ) : (
        <>
          <ul className="space-y-3">
            {items.map(r => (
              <li key={r.id} className="border border-border-soft rounded-lg bg-surface p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-text mb-1">{r.reason}</p>
                    <div className="flex flex-wrap gap-3 text-xs text-text-muted">
                      <span>Reporter: {r.reporter_user_id}</span>
                      {r.target_user_id && <span>Target user: {r.target_user_id}</span>}
                      {r.target_startup_id && <span>Target startup: {r.target_startup_id}</span>}
                      <span>{formatDate(r.created_at)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${
                      r.status === "open" ? "bg-primary-tint text-primary" :
                      r.status === "actioned" ? "text-success-text" : "text-text-muted"
                    }`}>
                      {r.status}
                    </span>
                    {r.status === "open" && (
                      <Button variant="secondary" size="sm" onClick={() => setResolving({ id: r.id, status: "reviewed" })}>
                        Resolve
                      </Button>
                    )}
                  </div>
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

      {resolving && (
        <Modal open onClose={() => setResolving(null)} title="Resolve report">
          <div className="space-y-4">
            <div>
              <label htmlFor="resolution" className="text-sm text-text-muted block mb-1">Resolution</label>
              <select
                id="resolution"
                value={resolving.status}
                onChange={e => setResolving(r => ({ ...r, status: e.target.value }))}
                className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                {RESOLUTION_OPTS.map(o => <option key={o} value={o} className="capitalize">{o}</option>)}
              </select>
            </div>
            <div className="flex gap-3 justify-end">
              <Button variant="ghost" onClick={() => setResolving(null)}>Cancel</Button>
              <Button variant="primary" onClick={handleResolve} loading={submitting}>Confirm</Button>
            </div>
          </div>
        </Modal>
      )}
    </main>
  );
}
