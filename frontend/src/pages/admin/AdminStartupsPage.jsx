import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, EmptyState, Modal, Skeleton, useToast } from "../../components/ui";
import { CategoryBadge, StatusBadge } from "../../components/domain";

const STATUS_OPTS = ["", "draft", "under_review", "live", "needs_improvement"];
const CATEGORY_OPTS = ["", "normal", "premium"];
const FLAGGED_OPTS = ["", "true", "false"];

export default function AdminStartupsPage() {
  const [items, setItems] = useState([]);
  const [meta, setMeta] = useState(null);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [flaggedFilter, setFlaggedFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [detail, setDetail] = useState(null);
  const { toast } = useToast();
  const abortRef = useRef(null);

  const load = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    const qs = new URLSearchParams({ page, limit: 20 });
    if (statusFilter) qs.set("status", statusFilter);
    if (categoryFilter) qs.set("category", categoryFilter);
    if (flaggedFilter) qs.set("flagged", flaggedFilter);

    api.get(`/admin/startups?${qs}`)
      .then(({ data, meta: m, error: e }) => {
        if (ctrl.signal.aborted) return;
        if (e) { setError(e.message || "Failed to load startups."); return; }
        setItems(data ?? []);
        setMeta(m);
      })
      .finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, [page, statusFilter, categoryFilter, flaggedFilter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [statusFilter, categoryFilter, flaggedFilter]);

  async function openDetail(id) {
    setDetail({ _loading: true });
    const { data, error: e } = await api.get(`/admin/startups/${id}`);
    if (e) { toast({ message: e.message || "Failed to load startup.", variant: "error" }); setDetail(null); return; }
    setDetail(data);
  }

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">Startup Moderation</h1>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-5">
        <FilterSelect id="status-f" label="Status" value={statusFilter} onChange={setStatusFilter} options={STATUS_OPTS} />
        <FilterSelect id="cat-f" label="Category" value={categoryFilter} onChange={setCategoryFilter} options={CATEGORY_OPTS} />
        <FilterSelect id="flag-f" label="Flagged" value={flaggedFilter} onChange={setFlaggedFilter} options={FLAGGED_OPTS} labels={{ "": "Any", "true": "Flagged", "false": "Unflagged" }} />
      </div>

      {error && <p className="text-sm text-risk-text mb-4">{error}</p>}

      {loading ? (
        <ul className="space-y-3">
          {[...Array(5)].map((_, i) => <li key={i} className="border border-border-soft rounded-lg p-4"><Skeleton className="h-5 w-48 mb-2" /><Skeleton className="h-4 w-32" /></li>)}
        </ul>
      ) : items.length === 0 ? (
        <EmptyState title="No startups found" />
      ) : (
        <>
          <ul className="space-y-3">
            {items.map(s => (
              <li key={s.id} className="border border-border-soft rounded-lg bg-surface p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium text-text">{s.company_name || `Startup #${s.id}`}</p>
                  <div className="flex flex-wrap gap-2 mt-1">
                    <StatusBadge status={s.status} />
                    <CategoryBadge category={s.category} />
                    {s.is_flagged && (
                      <span className="text-xs font-medium px-2 py-0.5 rounded border border-risk-text text-risk-text" style={{ background: "var(--risk-tint)" }}>
                        ⚑ Flagged
                      </span>
                    )}
                  </div>
                </div>
                <Button variant="secondary" size="sm" onClick={() => openDetail(s.id)}>Review</Button>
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
        <StartupDetailModal
          startup={detail._loading ? null : detail}
          onClose={() => setDetail(null)}
          onDone={() => { setDetail(null); load(); }}
          toast={toast}
        />
      )}
    </main>
  );
}

function FilterSelect({ id, label, value, onChange, options, labels = {} }) {
  return (
    <div>
      <label htmlFor={id} className="text-xs text-text-muted block mb-1 capitalize">{label}</label>
      <select id={id} value={value} onChange={e => onChange(e.target.value)}
        className="border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
        {options.map(o => <option key={o} value={o}>{labels[o] ?? (o || `All ${label.toLowerCase()}s`)}</option>)}
      </select>
    </div>
  );
}

function StartupDetailModal({ startup, onClose, onDone, toast }) {
  const [categoryInput, setCategoryInput] = useState("");
  const [categoryReason, setCategoryReason] = useState("");
  const [showCategoryForm, setShowCategoryForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  if (!startup) {
    return (
      <Modal open onClose={onClose} title="Startup detail">
        <div className="space-y-3 py-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-64" />
        </div>
      </Modal>
    );
  }

  async function action(path, body = {}) {
    setSubmitting(true);
    const { error: e } = await api.post(path, body);
    setSubmitting(false);
    if (e) { toast({ message: e.message || "Action failed.", variant: "error" }); return; }
    toast({ message: "Done.", variant: "success" });
    onDone();
  }

  async function handleCategory() {
    if (!categoryInput || !categoryReason.trim()) {
      toast({ message: "Category and reason are required.", variant: "error" }); return;
    }
    await action(`/admin/startups/${startup.id}/category`, { category: categoryInput, reason: categoryReason.trim() });
  }

  return (
    <Modal open onClose={onClose} title={startup.company_name || `Startup #${startup.id}`}>
      <div className="space-y-5 max-h-[70vh] overflow-y-auto pr-1">
        {/* Meta */}
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={startup.status} />
          <CategoryBadge category={startup.category_override ?? startup.ai_evaluation?.category ?? startup.category} />
          {startup.is_flagged && (
            <span className="text-xs font-medium px-2 py-0.5 rounded border border-risk-text text-risk-text" style={{ background: "var(--risk-tint)" }}>⚑ Flagged</span>
          )}
        </div>

        {/* AI history */}
        {startup.ai_history && startup.ai_history.length > 0 && (
          <section>
            <h3 className="text-sm font-semibold text-text mb-2">AI Evaluation History</h3>
            <ul className="space-y-2">
              {startup.ai_history.map((ev, i) => (
                <li key={i} className="rounded border border-border-soft p-3 text-xs">
                  <div className="flex justify-between mb-1">
                    <span className="font-medium text-text">Score: {ev.total_score}</span>
                    <CategoryBadge category={ev.category} />
                  </div>
                  <p className="text-text-muted">{formatDate(ev.created_at)} · {ev.model_name} v{ev.rubric_version}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Actions */}
        <section>
          <h3 className="text-sm font-semibold text-text mb-2">Actions</h3>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" loading={submitting}
              onClick={() => action(`/admin/startups/${startup.id}/re-evaluate`, {})}>
              Re-evaluate
            </Button>
            {startup.is_flagged ? (
              <Button variant="secondary" size="sm" loading={submitting}
                onClick={() => action(`/admin/startups/${startup.id}/unflag`, {})}>
                Unflag
              </Button>
            ) : (
              <Button variant="secondary" size="sm" loading={submitting}
                onClick={() => action(`/admin/startups/${startup.id}/flag`, {})}>
                Flag
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => setShowCategoryForm(f => !f)}>
              Override category
            </Button>
          </div>
        </section>

        {showCategoryForm && (
          <div className="space-y-3 p-3 rounded border border-border-soft bg-surface-muted">
            <div>
              <label htmlFor="cat-input" className="text-xs text-text-muted block mb-1">Category</label>
              <select id="cat-input" value={categoryInput} onChange={e => setCategoryInput(e.target.value)}
                className="border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary w-full">
                <option value="">Select…</option>
                <option value="normal">Normal</option>
                <option value="premium">Premium</option>
              </select>
            </div>
            <div>
              <label htmlFor="cat-reason" className="text-xs text-text-muted block mb-1">Reason (required)</label>
              <textarea id="cat-reason" rows={2} value={categoryReason} onChange={e => setCategoryReason(e.target.value)}
                className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
            </div>
            <div className="flex gap-2">
              <Button variant="primary" size="sm" onClick={handleCategory} loading={submitting}>Apply</Button>
              <Button variant="ghost" size="sm" onClick={() => setShowCategoryForm(false)}>Cancel</Button>
            </div>
          </div>
        )}

        <div className="pt-2">
          <Button variant="ghost" onClick={onClose}>Close</Button>
        </div>
      </div>
    </Modal>
  );
}
