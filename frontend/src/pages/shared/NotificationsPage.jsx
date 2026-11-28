import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, EmptyState, Skeleton, useToast } from "../../components/ui";

const TABS = ["all", "unread"];

export default function NotificationsPage() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [markingAll, setMarkingAll] = useState(false);
  const { toast } = useToast();
  const abortRef = useRef(null);

  const load = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    const params = `page=${page}&limit=20${tab === "unread" ? "&unread_only=true" : ""}`;
    api.get(`/notifications?${params}`)
      .then(({ data, meta: m, error: e }) => {
        if (ctrl.signal.aborted) return;
        if (e) { setError(e.message || "Failed to load notifications."); return; }
        setItems(data ?? []);
        setMeta(m);
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, [page, tab]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [tab]);

  async function markRead(id) {
    await api.post(`/notifications/${id}/read`, {});
    setItems(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  }

  async function markAllRead() {
    setMarkingAll(true);
    const { error: e } = await api.post("/notifications/read-all", {});
    setMarkingAll(false);
    if (e) { toast({ message: e.message || "Failed to mark all read.", variant: "error" }); return; }
    setItems(prev => prev.map(n => ({ ...n, is_read: true })));
    toast({ message: "All notifications marked as read.", variant: "success" });
  }

  const hasUnread = items.some(n => !n.is_read);

  return (
    <main className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold text-text">Notifications</h1>
        {hasUnread && (
          <Button variant="ghost" size="sm" onClick={markAllRead} loading={markingAll}>Mark all read</Button>
        )}
      </div>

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
          {[...Array(6)].map((_, i) => (
            <li key={i} className="rounded-lg border border-border-soft p-4">
              <Skeleton className="h-4 w-3/4 mb-2" />
              <Skeleton className="h-3 w-24" />
            </li>
          ))}
        </ul>
      ) : items.length === 0 ? (
        <EmptyState
          title={tab === "unread" ? "No unread notifications" : "No notifications yet"}
          message={tab === "unread" ? "You are all caught up." : "Notifications about your account will appear here."}
        />
      ) : (
        <>
          <ul className="space-y-2">
            {items.map(notif => (
              <li
                key={notif.id}
                className={`rounded-lg border p-4 flex gap-3 items-start ${
                  notif.is_read ? "border-border-soft bg-surface" : "border-border bg-primary-tint"
                }`}
              >
                {!notif.is_read && (
                  <span
                    aria-label="Unread"
                    className="mt-1.5 h-2 w-2 rounded-full shrink-0"
                    style={{ background: "var(--primary)" }}
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-text leading-snug">{notif.message}</p>
                  <p className="text-xs text-text-muted mt-1">{formatDate(notif.created_at)}</p>
                </div>
                {!notif.is_read && (
                  <button
                    onClick={() => markRead(notif.id)}
                    aria-label="Mark as read"
                    className="shrink-0 text-xs text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded min-h-[36px] px-1"
                  >
                    Mark read
                  </button>
                )}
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
