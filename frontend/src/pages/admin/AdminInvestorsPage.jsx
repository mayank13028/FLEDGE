import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { fetchProtectedFileBlobUrl, isProtectedFilePath } from "../../lib/format";
import { Button, EmptyState, Field, Modal, Skeleton, useToast } from "../../components/ui";
import { StatusBadge } from "../../components/domain";

const TABS = ["pending", "all"];
const STATUS_OPTS = ["pending", "approved", "rejected"];

export default function AdminInvestorsPage() {
  const [tab, setTab] = useState("pending");
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const { toast } = useToast();
  const abortRef = useRef(null);

  const load = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    const base = tab === "pending" ? "/admin/investors/pending" : "/admin/investors";
    const statusQ = tab === "all" && statusFilter ? `&status=${statusFilter}` : "";
    api.get(`${base}?page=${page}&limit=20${statusQ}`)
      .then(({ data, meta: m, error: e }) => {
        if (ctrl.signal.aborted) return;
        if (e) { setError(e.message || "Failed to load investors."); return; }
        setItems(data ?? []);
        setMeta(m);
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, [tab, page, statusFilter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [tab, statusFilter]);

  async function openDetail(id) {
    setDetailLoading(true);
    setDetail({ _loading: true });
    const { data, error: e } = await api.get(`/admin/investors/${id}`);
    setDetailLoading(false);
    if (e) { toast({ message: e.message || "Failed to load investor.", variant: "error" }); setDetail(null); return; }
    setDetail(data);
  }

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">Investor Verification</h1>

      <div className="flex gap-1 mb-4 border-b border-border-soft" role="tablist">
        {TABS.map(t => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize border-b-2 -mb-px transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${tab === t ? "border-primary text-primary" : "border-transparent text-text-muted hover:text-text"}`}
          >
            {t === "pending" ? "Pending queue" : "All investors"}
          </button>
        ))}
      </div>

      {tab === "all" && (
        <div className="mb-4 max-w-xs">
          <label htmlFor="status-filter" className="text-xs text-text-muted block mb-1">Status filter</label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <option value="">All statuses</option>
            {STATUS_OPTS.map(s => <option key={s} value={s} className="capitalize">{s}</option>)}
          </select>
        </div>
      )}

      {error && <p className="text-sm text-risk-text mb-4">{error}</p>}

      {loading ? (
        <ul className="space-y-3">
          {[...Array(5)].map((_, i) => <li key={i} className="border border-border-soft rounded-lg p-4"><Skeleton className="h-5 w-48 mb-2" /><Skeleton className="h-4 w-32" /></li>)}
        </ul>
      ) : items.length === 0 ? (
        <EmptyState title={tab === "pending" ? "No pending verifications" : "No investors found"} />
      ) : (
        <>
          <ul className="space-y-3">
            {items.map(inv => (
              <li key={inv.id} className="border border-border-soft rounded-lg bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-text">{inv.organisation_name || "—"}</p>
                  <p className="text-xs text-text-muted capitalize">{inv.org_type} · {inv.contact_person}</p>
                  <div className="mt-1"><StatusBadge status={inv.verification_status} /></div>
                </div>
                <Button variant="secondary" size="sm" onClick={() => openDetail(inv.id)}>Review</Button>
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

      {detail && (
        <InvestorDetailModal
          investor={detail._loading ? null : detail}
          loading={detailLoading}
          onClose={() => setDetail(null)}
          onDone={() => { setDetail(null); load(); }}
          toast={toast}
        />
      )}
    </main>
  );
}

function InvestorDetailModal({ investor, loading, onClose, onDone, toast }) {
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  async function handleApprove() {
    setSubmitting(true);
    const { error: e } = await api.post(`/admin/investors/${investor.id}/approve`, {});
    setSubmitting(false);
    if (e) { toast({ message: e.message || "Could not approve.", variant: "error" }); return; }
    toast({ message: "Investor approved.", variant: "success" });
    onDone();
  }

  async function handleReject() {
    setSubmitting(true);
    const body = rejectReason.trim() ? { reason: rejectReason.trim() } : {};
    const { error: e } = await api.post(`/admin/investors/${investor.id}/reject`, body);
    setSubmitting(false);
    if (e) { toast({ message: e.message || "Could not reject.", variant: "error" }); return; }
    toast({ message: "Investor rejected. Reason sent as notification.", variant: "success" });
    onDone();
  }

  return (
    <Modal open onClose={onClose} title="Investor review">
      {loading || !investor ? (
        <div className="space-y-3 py-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-64" />
          <Skeleton className="h-4 w-40" />
        </div>
      ) : (
        <div className="space-y-4">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            {[
              ["Organisation", investor.organisation_name],
              ["Type", <span className="capitalize">{investor.org_type}</span>],
              ["Contact", investor.contact_person],
              ["Status", <StatusBadge status={investor.verification_status} />],
              ["Member since", formatDate(investor.user?.created_at)],
              ["Email", investor.user?.email],
              ["Sectors", (investor.interested_sectors ?? []).join(", ") || "—"],
              ["Stages", <span className="capitalize">{(investor.preferred_stages ?? []).join(", ") || "—"}</span>],
            ].map(([k, v]) => (
              <><dt key={`dt-${k}`} className="text-text-muted">{k}</dt><dd key={`dd-${k}`} className="text-text font-medium">{v ?? "—"}</dd></>
            ))}
          </dl>

          {investor.proof_url && isProtectedFilePath(investor.proof_url) && (
            <ProofLink path={investor.proof_url} />
          )}

          {!showReject ? (
            <div className="flex gap-3 flex-wrap pt-2">
              {investor.verification_status !== "approved" && (
                <Button variant="primary" onClick={handleApprove} loading={submitting}>Approve</Button>
              )}
              {investor.verification_status !== "rejected" && (
                <Button variant="secondary" onClick={() => setShowReject(true)}>Reject…</Button>
              )}
              <Button variant="ghost" onClick={onClose}>Close</Button>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              <div>
                <label htmlFor="reject-reason" className="text-xs text-text-muted block mb-1">
                  Rejection reason (optional — sent to investor as notification)
                </label>
                <textarea
                  id="reject-reason"
                  rows={3}
                  maxLength={500}
                  value={rejectReason}
                  onChange={e => setRejectReason(e.target.value)}
                  className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                />
                <p className="text-xs text-text-muted text-right">{rejectReason.length}/500</p>
              </div>
              <div className="flex gap-3">
                <Button variant="secondary" onClick={handleReject} loading={submitting}>Confirm rejection</Button>
                <Button variant="ghost" onClick={() => setShowReject(false)}>Cancel</Button>
              </div>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

function ProofLink({ path }) {
  const [url, setUrl] = useState(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let objectUrl;
    fetchProtectedFileBlobUrl(path)
      .then(u => { objectUrl = u; setUrl(u); })
      .catch(() => setErr(true));
    return () => { if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [path]);

  if (err) return <p className="text-xs text-risk-text">Could not load proof document.</p>;
  if (!url) return <p className="text-xs text-text-muted">Loading proof document…</p>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer"
      className="text-sm text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded">
      View proof document ↗
    </a>
  );
}
