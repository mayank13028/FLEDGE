import { CompanyLogo } from "../../components/domain/CompanyLogo";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { formatDate, formatInrPaise, formatNumber } from "../../lib/format";
import { Button, Card, ConfirmModal, DataTable, Modal, Skeleton, useToast } from "../../components/ui";
import { CategoryBadge, StatusBadge } from "../../components/domain";

const TABS = ["all", "flagged"];
const STATUS_OPTS = ["", "draft", "under_review", "live", "needs_improvement"];
const CATEGORY_OPTS = ["", "normal", "premium"];
const FLAGGED_OPTS = ["", "true", "false"];

export default function AdminStartupsPage() {
  const [tab, setTab] = useState("all");
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [flaggedFilter, setFlaggedFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);

  // Confirm actions: { type: "flag"|"unflag"|"re_evaluate"|"category", id, name }
  const [confirmAction, setConfirmAction] = useState(null);
  const [categoryInput, setCategoryInput] = useState("normal");
  const [categoryReason, setCategoryReason] = useState("");

  const queryClient = useQueryClient();
  const { toast } = useToast();

  const listQuery = useQuery({
    queryKey: ["admin", "startups", tab, page, statusFilter, categoryFilter, flaggedFilter],
    queryFn: async () => {
      if (tab === "flagged") {
        const res = await api.get(`/admin/startups/flagged?page=${page}&limit=20`);
        if (res.error) throw res.error;
        return { items: res.data ?? [], meta: res.meta ?? null };
      }
      const qs = new URLSearchParams({ page: String(page), limit: "20" });
      if (statusFilter) qs.set("status", statusFilter);
      if (categoryFilter) qs.set("category", categoryFilter);
      if (flaggedFilter) qs.set("flagged", flaggedFilter);
      const res = await api.get(`/admin/startups?${qs}`);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta ?? null };
    },
  });

  const detailQuery = useQuery({
    queryKey: ["admin", "startup", selectedId],
    enabled: selectedId != null,
    queryFn: async () => {
      const res = await api.get(`/admin/startups/${selectedId}`);
      if (res.error) throw res.error;
      return res.data;
    },
  });

  const actionMutation = useMutation({
    mutationFn: async ({ path, body = {} }) => {
      const res = await api.post(path, body);
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: (_data, vars) => {
      toast({ message: vars.successMsg || "Action completed.", variant: "success" });
      setConfirmAction(null);
      setCategoryReason("");
      queryClient.invalidateQueries({ queryKey: ["admin", "startups"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "startup", selectedId] });
    },
    onError: (err) => {
      toast({ message: err?.message || "Action failed.", variant: "error" });
    },
  });

  const columns = [
    {
      key: "company_name",
      header: "Startup",
      render: (s) => (
        <span className="inline-flex items-center gap-2 font-medium text-text"><CompanyLogo size="sm" name={s.company_name} logoUrl={s.logo_url} />{s.company_name || `Startup #${s.id}`}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (s) => <StatusBadge status={s.status} />,
    },
    {
      key: "category",
      header: "Category",
      render: (s) => <CategoryBadge category={s.category} />,
    },
    {
      key: "is_flagged",
      header: "Flagged",
      render: (s) =>
        s.is_flagged ? (
          <span className="text-xs font-medium px-2 py-0.5 rounded border border-risk-text text-risk-text bg-risk-tint">
            Flagged
          </span>
        ) : (
          <span className="text-xs text-text-muted">No</span>
        ),
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (s) => (
        <Button variant="secondary" size="sm" onClick={() => setSelectedId(s.id)}>
          Review
        </Button>
      ),
    },
  ];

  const startup = detailQuery.data;

  function runConfirmedAction() {
    if (!confirmAction) return;
    const { type, id } = confirmAction;
    if (type === "flag") {
      actionMutation.mutate({ path: `/admin/startups/${id}/flag`, successMsg: "Startup flagged." });
    } else if (type === "unflag") {
      actionMutation.mutate({ path: `/admin/startups/${id}/unflag`, successMsg: "Startup unflagged." });
    } else if (type === "re_evaluate") {
      actionMutation.mutate({ path: `/admin/startups/${id}/re-evaluate`, successMsg: "Re-evaluation queued." });
    } else if (type === "category") {
      if (!categoryReason.trim()) {
        toast({ message: "Reason is required for category override.", variant: "error" });
        return;
      }
      actionMutation.mutate({
        path: `/admin/startups/${id}/category`,
        body: { category: categoryInput, reason: categoryReason.trim() },
        successMsg: `Category updated to ${categoryInput}.`,
      });
    }
  }

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">Startup Moderation</h1>

      <div className="flex gap-1 mb-4 border-b border-border-soft" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => {
              setTab(t);
              setPage(1);
            }}
            className={`px-4 py-2.5 min-h-[44px] text-sm font-medium capitalize border-b-2 -mb-px transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              tab === t
                ? "border-primary text-primary"
                : "border-transparent text-text-muted hover:text-text"
            }`}
          >
            {t === "flagged" ? "Flagged queue" : "All startups"}
          </button>
        ))}
      </div>

      {tab === "all" && (
        <div className="flex flex-wrap gap-3 mb-5">
          <FilterSelect
            id="status-f"
            label="Status"
            value={statusFilter}
            onChange={(v) => { setStatusFilter(v); setPage(1); }}
            options={STATUS_OPTS}
          />
          <FilterSelect
            id="cat-f"
            label="Category"
            value={categoryFilter}
            onChange={(v) => { setCategoryFilter(v); setPage(1); }}
            options={CATEGORY_OPTS}
          />
          <FilterSelect
            id="flag-f"
            label="Flagged"
            value={flaggedFilter}
            onChange={(v) => { setFlaggedFilter(v); setPage(1); }}
            options={FLAGGED_OPTS}
            labels={{ "": "Any", true: "Flagged", false: "Unflagged" }}
          />
        </div>
      )}

      {listQuery.error && (
        <Card className="p-4 mb-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm text-risk-text">
            {listQuery.error?.message || "Failed to load startups."}
          </p>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={listQuery.data?.items ?? []}
        loading={listQuery.isLoading}
        emptyTitle={tab === "flagged" ? "No flagged startups" : "No startups found"}
        meta={listQuery.data?.meta}
        onPageChange={setPage}
      />

      {/* Startup Detail Modal */}
      <Modal
        open={selectedId != null}
        onClose={() => setSelectedId(null)}
        title={startup?.company_name || `Startup #${selectedId}`}
        className="max-w-2xl"
      >
        {detailQuery.isLoading || !startup ? (
          <div className="space-y-3 py-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-64" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : detailQuery.error ? (
          <p className="text-sm text-risk-text">
            {detailQuery.error?.message || "Failed to load startup details."}
          </p>
        ) : (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={startup.status} />
              <CategoryBadge
                category={startup.category_override ?? startup.ai_evaluation?.category ?? "normal"}
              />
              {startup.is_flagged && (
                <span className="text-xs font-medium px-2 py-0.5 rounded border border-risk-text text-risk-text bg-risk-tint">
                  Flagged
                </span>
              )}
            </div>

            {startup.tagline && (
              <p className="text-sm text-text-muted">{startup.tagline}</p>
            )}

            {/* Profile overview */}
            <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs border border-border-soft rounded-lg p-3 bg-surface-muted">
              <div><dt className="text-text-muted">Sector</dt><dd className="font-medium text-text">{startup.sector || "—"}</dd></div>
              <div><dt className="text-text-muted">Stage</dt><dd className="font-medium text-text capitalize">{startup.stage || "—"}</dd></div>
              <div><dt className="text-text-muted">Location</dt><dd className="font-medium text-text">{startup.location || "—"}</dd></div>
              <div><dt className="text-text-muted">Ask</dt><dd className="font-medium text-text">{formatInrPaise(startup.ask_amount) || "—"}</dd></div>
              <div><dt className="text-text-muted">Equity</dt><dd className="font-medium text-text">{startup.equity_offered != null ? `${startup.equity_offered}%` : "—"}</dd></div>
              <div><dt className="text-text-muted">Revenue</dt><dd className="font-medium text-text">{formatInrPaise(startup.revenue) || "—"}</dd></div>
              <div><dt className="text-text-muted">Users</dt><dd className="font-medium text-text">{formatNumber(startup.users_count) || "—"}</dd></div>
              <div><dt className="text-text-muted">Team</dt><dd className="font-medium text-text">{formatNumber(startup.team_size) || "—"}</dd></div>
              <div><dt className="text-text-muted">Completion</dt><dd className="font-medium text-text">{startup.completion_pct ?? 0}%</dd></div>
            </dl>

            {/* Narrative fields */}
            <div className="space-y-3 text-sm">
              {[
                ["Problem", startup.problem],
                ["Solution", startup.solution],
                ["Target Market", startup.target_market],
                ["Business Model", startup.business_model],
                ["Use of Funds", startup.use_of_funds],
              ]
                .filter(([, val]) => Boolean(val))
                .map(([label, val]) => (
                  <div key={label}>
                    <h3 className="text-xs font-semibold text-text-muted uppercase tracking-wide mb-1">
                      {label}
                    </h3>
                    <p className="text-text whitespace-pre-wrap break-words">{val}</p>
                  </div>
                ))}
            </div>

            {/* AI History */}
            <section>
              <h3 className="text-sm font-semibold text-text mb-2">AI Evaluation History</h3>
              {!startup.ai_history || startup.ai_history.length === 0 ? (
                <p className="text-xs text-text-muted">No AI evaluations yet.</p>
              ) : (
                <ul className="space-y-2.5">
                  {startup.ai_history.map((ev, i) => (
                    <li key={i} className="rounded-lg border border-border-soft p-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-text">Score: {ev.total_score} / 100</span>
                        <CategoryBadge category={ev.category} />
                      </div>
                      {ev.summary && (
                        <p className="rounded p-2 bg-ai-bg text-ink leading-relaxed">
                          {ev.summary}
                        </p>
                      )}
                      <p className="text-text-muted">
                        {formatDate(ev.created_at)} · {ev.model_name} (rubric {ev.rubric_version})
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            {/* Moderation Actions */}
            <div className="flex flex-wrap gap-2 pt-3 border-t border-border-soft">
              <Button
                variant="secondary"
                size="sm"
                onClick={() =>
                  setConfirmAction({
                    type: "re_evaluate",
                    id: startup.id,
                    name: startup.company_name,
                  })
                }
              >
                Re-evaluate
              </Button>
              {startup.is_flagged ? (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setConfirmAction({
                      type: "unflag",
                      id: startup.id,
                      name: startup.company_name,
                    })
                  }
                >
                  Unflag
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() =>
                    setConfirmAction({
                      type: "flag",
                      id: startup.id,
                      name: startup.company_name,
                    })
                  }
                >
                  Flag
                </Button>
              )}
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const current = startup.category_override ?? startup.ai_evaluation?.category ?? "normal";
                  setCategoryInput(current === "premium" ? "normal" : "premium");
                  setCategoryReason("");
                  setConfirmAction({
                    type: "category",
                    id: startup.id,
                    name: startup.company_name,
                  });
                }}
              >
                Override category
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setSelectedId(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* ConfirmModal for flag / unflag / re_evaluate / category override */}
      <ConfirmModal
        open={Boolean(confirmAction)}
        onClose={() => !actionMutation.isPending && setConfirmAction(null)}
        onConfirm={runConfirmedAction}
        loading={actionMutation.isPending}
        confirmDisabled={confirmAction?.type === "category" && !categoryReason.trim()}
        title={
          confirmAction?.type === "flag"
            ? "Flag startup?"
            : confirmAction?.type === "unflag"
            ? "Unflag startup?"
            : confirmAction?.type === "re_evaluate"
            ? "Queue AI re-evaluation?"
            : "Override startup category?"
        }
        description={
          confirmAction?.type === "re_evaluate"
            ? `This will enqueue a new AI evaluation job for ${confirmAction?.name || "this startup"}.`
            : confirmAction?.type === "category"
            ? "Select the new category and provide a reason for the audit log."
            : `Confirm action for ${confirmAction?.name || "this startup"}.`
        }
        confirmLabel={
          confirmAction?.type === "category"
            ? "Apply override"
            : confirmAction?.type === "re_evaluate"
            ? "Queue re-evaluation"
            : "Confirm"
        }
      >
        {confirmAction?.type === "category" && (
          <div className="space-y-3">
            <div>
              <label htmlFor="cat-input" className="text-xs font-medium text-text block mb-1">
                Category
              </label>
              <select
                id="cat-input"
                value={categoryInput}
                onChange={(e) => setCategoryInput(e.target.value)}
                className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <option value="normal">Normal</option>
                <option value="premium">Premium</option>
              </select>
            </div>
            <div>
              <label htmlFor="cat-reason" className="text-xs font-medium text-text block mb-1">
                Reason (required)
              </label>
              <textarea
                id="cat-reason"
                rows={3}
                value={categoryReason}
                onChange={(e) => setCategoryReason(e.target.value)}
                placeholder="Explain why this category is being overridden..."
                className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              />
            </div>
          </div>
        )}
      </ConfirmModal>
    </main>
  );
}

function FilterSelect({ id, label, value, onChange, options, labels = {} }) {
  return (
    <div>
      <label htmlFor={id} className="text-xs text-text-muted block mb-1 capitalize">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {labels[o] ?? (o || `All ${label.toLowerCase()}s`)}
          </option>
        ))}
      </select>
    </div>
  );
}
