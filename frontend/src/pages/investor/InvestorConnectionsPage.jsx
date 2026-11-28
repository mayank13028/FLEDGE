import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, EmptyState, Skeleton, useToast } from "../../components/ui";

export default function InvestorConnectionsPage() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { toast } = useToast();
  const abortRef = useRef(null);

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    api.get(`/investor/connections?page=${page}&limit=20`)
      .then(({ data, meta: m, error: e }) => {
        if (ctrl.signal.aborted) return;
        if (e) { setError(e.message || "Failed to load connections."); return; }
        setItems(data ?? []);
        setMeta(m);
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, [page]);

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ message: `${label} copied.`, variant: "success" });
    } catch {
      toast({ message: "Could not copy to clipboard.", variant: "error" });
    }
  }

  return (
    <main className="max-w-3xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">Connections</h1>

      {error && <p className="text-sm text-risk-text mb-4">{error}</p>}

      {loading ? (
        <ul className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <li key={i} className="rounded-lg border border-border-soft p-4">
              <Skeleton className="h-5 w-40 mb-2" />
              <Skeleton className="h-4 w-56 mb-1" />
              <Skeleton className="h-4 w-32" />
            </li>
          ))}
        </ul>
      ) : items.length === 0 ? (
        <EmptyState
          title="No connections yet"
          message="When a founder accepts your interest, their contact details will appear here."
        />
      ) : (
        <>
          <ul className="space-y-3">
            {items.map(conn => {
              const { contact, startup_id, created_at } = conn;
              return (
                <li key={conn.id} className="rounded-lg border border-border-soft bg-surface p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <Link
                      to={`/startups/${startup_id}`}
                      className="text-sm font-medium text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                    >
                      Startup #{startup_id}
                    </Link>
                    <span className="text-xs text-text-muted">Connected {formatDate(created_at)}</span>
                  </div>
                  {contact ? (
                    <dl className="space-y-2">
                      {contact.name && (
                        <ContactRow label="Name" value={contact.name} onCopy={() => copyText(contact.name, "Name")} />
                      )}
                      {contact.email && (
                        <ContactRow label="Email" value={contact.email} onCopy={() => copyText(contact.email, "Email")} />
                      )}
                      {contact.phone && (
                        <ContactRow label="Phone" value={contact.phone} onCopy={() => copyText(contact.phone, "Phone")} />
                      )}
                    </dl>
                  ) : (
                    <p className="text-sm text-text-muted">Contact details not available.</p>
                  )}
                </li>
              );
            })}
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

function ContactRow({ label, value, onCopy }) {
  return (
    <div className="flex items-center gap-2">
      <dt className="text-xs font-medium text-text-muted w-12 shrink-0">{label}</dt>
      <dd className="text-sm text-text flex-1 break-all">{value}</dd>
      <button
        onClick={onCopy}
        aria-label={`Copy ${label}`}
        className="shrink-0 text-xs text-primary border border-primary rounded px-2 py-1 hover:bg-primary-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-primary min-h-[36px]"
      >
        Copy
      </button>
    </div>
  );
}
