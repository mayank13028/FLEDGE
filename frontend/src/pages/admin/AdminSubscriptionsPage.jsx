import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { formatDate, formatInrPaise } from "../../lib/format";
import { Button, EmptyState, Skeleton } from "../../components/ui";

const TABS = ["subscriptions", "payments"];

export default function AdminSubscriptionsPage() {
  const [tab, setTab] = useState("subscriptions");
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const abortRef = useRef(null);

  const load = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    const path = tab === "subscriptions"
      ? `/admin/subscriptions?page=${page}&limit=20`
      : `/admin/payments?page=${page}&limit=20`;

    api.get(path)
      .then(({ data, meta: m, error: e }) => {
        if (ctrl.signal.aborted) return;
        if (e) { setError(e.message || "Failed to load data."); return; }
        setItems(data ?? []);
        setMeta(m);
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, [tab, page]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [tab]);

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">Subscriptions &amp; Payments</h1>

      <div className="flex gap-1 mb-5 border-b border-border-soft" role="tablist">
        {TABS.map(t => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${tab === t ? "border-primary text-primary" : "border-transparent text-text-muted hover:text-text"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {error && <p className="text-sm text-risk-text mb-4">{error}</p>}

      {loading ? (
        <div className="space-y-3">
          {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-10 w-full rounded" />)}
        </div>
      ) : items.length === 0 ? (
        <EmptyState title={`No ${tab} found`} />
      ) : tab === "subscriptions" ? (
        <SubscriptionsTable items={items} />
      ) : (
        <PaymentsTable items={items} />
      )}

      {meta && meta.totalPages > 1 && !loading && (
        <div className="flex items-center justify-between mt-6">
          <Button variant="secondary" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}>Previous</Button>
          <span className="text-sm text-text-muted">Page {meta.page} of {meta.totalPages}</span>
          <Button variant="secondary" size="sm" onClick={() => setPage(p => p + 1)} disabled={page >= meta.totalPages}>Next</Button>
        </div>
      )}
    </main>
  );
}

function SubscriptionsTable({ items }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse min-w-[600px]">
        <thead>
          <tr className="border-b border-border-soft">
            {["Investor ID", "Plan", "Status", "Start", "End", "Cancelled"].map(h => (
              <th key={h} className="text-left py-2 pr-4 text-text-muted font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map(s => (
            <tr key={s.id} className="border-b border-border-soft">
              <td className="py-2 pr-4 text-text">{s.investor_id}</td>
              <td className="py-2 pr-4 text-text capitalize">{s.plan}</td>
              <td className="py-2 pr-4 text-text capitalize">{s.status}</td>
              <td className="py-2 pr-4 text-text-muted text-xs">{formatDate(s.start_date)}</td>
              <td className="py-2 pr-4 text-text-muted text-xs">{formatDate(s.end_date)}</td>
              <td className="py-2 text-text-muted text-xs">{s.renewal_cancelled ? "Yes" : "No"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PaymentsTable({ items }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm border-collapse min-w-[600px]">
        <thead>
          <tr className="border-b border-border-soft">
            {["Date", "Amount", "Status", "Order ID", "Payment ID"].map(h => (
              <th key={h} className="text-left py-2 pr-4 text-text-muted font-medium">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map(p => (
            <tr key={p.id} className="border-b border-border-soft">
              <td className="py-2 pr-4 text-text-muted text-xs">{formatDate(p.created_at)}</td>
              <td className="py-2 pr-4 text-text">{formatInrPaise(p.amount)}</td>
              <td className="py-2 pr-4 text-text capitalize">{p.status}</td>
              <td className="py-2 pr-4 text-text-muted text-xs font-mono break-all">{p.gateway_order_id || "—"}</td>
              <td className="py-2 text-text-muted text-xs font-mono break-all">{p.gateway_payment_id || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
