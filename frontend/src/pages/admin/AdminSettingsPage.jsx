import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { formatDate, formatInrPaise } from "../../lib/format";
import { Button, Card, ConfirmModal, DataTable, Skeleton, useToast } from "../../components/ui";

const TABS = ["settings", "audit"];
const RUBRIC_KEYS = [
  "traction",
  "team",
  "market",
  "funding_history",
  "future_planning",
  "product",
  "ask_realism",
];

export default function AdminSettingsPage() {
  const [tab, setTab] = useState("settings");
  const [auditPage, setAuditPage] = useState(1);
  const [form, setForm] = useState(null);
  const [confirmSave, setConfirmSave] = useState(false);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const settingsQuery = useQuery({
    queryKey: ["admin", "settings"],
    queryFn: async () => {
      const res = await api.get("/admin/settings");
      if (res.error) throw res.error;
      return res.data;
    },
  });

  useEffect(() => {
    if (settingsQuery.data) {
      setForm({
        premium_threshold: settingsQuery.data.premium_threshold,
        monthly_price_inr: settingsQuery.data.monthly_price_inr,
        annual_price_inr: settingsQuery.data.annual_price_inr,
        rubric_weights: { ...settingsQuery.data.rubric_weights },
      });
    }
  }, [settingsQuery.data]);

  const auditQuery = useQuery({
    queryKey: ["admin", "audit-logs", auditPage],
    enabled: tab === "audit",
    queryFn: async () => {
      const res = await api.get(`/admin/audit-logs?page=${auditPage}&limit=20`);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta ?? null };
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (payload) => {
      const res = await api.put("/admin/settings", payload);
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: (data) => {
      setConfirmSave(false);
      queryClient.setQueryData(["admin", "settings"], data);
      queryClient.invalidateQueries({ queryKey: ["admin", "audit-logs"] });
      toast({ message: "Platform settings saved.", variant: "success" });
    },
    onError: (err) => {
      toast({ message: err?.message || "Failed to save settings.", variant: "error" });
    },
  });

  const weightSum = form?.rubric_weights
    ? Object.values(form.rubric_weights).reduce((s, v) => s + (Number(v) || 0), 0)
    : 0;
  const sumOk = Math.abs(weightSum - 100) <= 0.01;
  const thresholdNum = Number(form?.premium_threshold);
  const thresholdOk = !Number.isNaN(thresholdNum) && thresholdNum >= 0 && thresholdNum <= 100;

  function handleSaveRequest(e) {
    e.preventDefault();
    if (!sumOk) {
      toast({ message: `Rubric weights must sum to 100 (currently ${weightSum}).`, variant: "error" });
      return;
    }
    if (!thresholdOk) {
      toast({ message: "Premium threshold must be between 0 and 100.", variant: "error" });
      return;
    }
    setConfirmSave(true);
  }

  function confirmAndSave() {
    saveMutation.mutate({
      premium_threshold: Number(form.premium_threshold),
      monthly_price_inr: Number(form.monthly_price_inr),
      annual_price_inr: Number(form.annual_price_inr),
      rubric_weights: Object.fromEntries(
        Object.entries(form.rubric_weights).map(([k, v]) => [k, Number(v)])
      ),
    });
  }

  const auditColumns = [
    {
      key: "created_at",
      header: "Date",
      render: (log) => <span className="text-xs text-text-muted">{formatDate(log.created_at)}</span>,
    },
    { key: "actor_user_id", header: "Actor ID" },
    {
      key: "action",
      header: "Action",
      render: (log) => <span className="font-medium text-text">{log.action}</span>,
    },
    {
      key: "entity",
      header: "Entity",
      render: (log) => <span className="capitalize text-text-muted">{log.entity}</span>,
    },
    { key: "entity_id", header: "Entity ID" },
  ];

  return (
    <main className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">Platform Settings</h1>

      <div className="flex gap-1 mb-6 border-b border-border-soft" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`px-4 py-2.5 min-h-[44px] text-sm font-medium capitalize border-b-2 -mb-px transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              tab === t
                ? "border-primary text-primary"
                : "border-transparent text-text-muted hover:text-text"
            }`}
          >
            {t === "audit" ? "Audit logs" : "Settings"}
          </button>
        ))}
      </div>

      {tab === "settings" ? (
        settingsQuery.error ? (
          <Card className="p-4 border-risk-text/30 bg-risk-tint">
            <p className="text-sm text-risk-text">
              {settingsQuery.error?.message || "Failed to load settings."}
            </p>
          </Card>
        ) : settingsQuery.isLoading || !form ? (
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12 w-full rounded" />
            ))}
          </div>
        ) : (
          <form onSubmit={handleSaveRequest} className="space-y-6 max-w-2xl">
            <Card className="p-5 space-y-4">
              <h2 className="text-base font-semibold text-text">Scoring &amp; Pricing</h2>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="pt" className="text-xs text-text-muted block mb-1">
                    Premium threshold (0–100)
                  </label>
                  <input
                    id="pt"
                    type="number"
                    min={0}
                    max={100}
                    value={form.premium_threshold}
                    onChange={(e) => setForm((f) => ({ ...f, premium_threshold: e.target.value }))}
                    className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                </div>
                <div>
                  <label htmlFor="mp" className="text-xs text-text-muted block mb-1">
                    Monthly price (paise)
                  </label>
                  <input
                    id="mp"
                    type="number"
                    min={0}
                    value={form.monthly_price_inr}
                    onChange={(e) => setForm((f) => ({ ...f, monthly_price_inr: e.target.value }))}
                    className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                  <p className="text-[11px] text-text-muted mt-1">
                    {formatInrPaise(form.monthly_price_inr) || "—"}
                  </p>
                </div>
                <div>
                  <label htmlFor="ap" className="text-xs text-text-muted block mb-1">
                    Annual price (paise)
                  </label>
                  <input
                    id="ap"
                    type="number"
                    min={0}
                    value={form.annual_price_inr}
                    onChange={(e) => setForm((f) => ({ ...f, annual_price_inr: e.target.value }))}
                    className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  />
                  <p className="text-[11px] text-text-muted mt-1">
                    {formatInrPaise(form.annual_price_inr) || "—"}
                  </p>
                </div>
              </div>
            </Card>

            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-text">Rubric Weights</h2>
                <span className={`text-xs font-semibold tabular-nums ${sumOk ? "text-success-text" : "text-risk-text"}`}>
                  Sum: {weightSum} / 100
                </span>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {RUBRIC_KEYS.map((key) => (
                  <div key={key} className="flex items-center justify-between gap-3">
                    <label htmlFor={`w-${key}`} className="text-xs text-text capitalize">
                      {key.replace(/_/g, " ")}
                    </label>
                    <input
                      id={`w-${key}`}
                      type="number"
                      min={0}
                      max={100}
                      value={form.rubric_weights[key] ?? ""}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          rubric_weights: { ...f.rubric_weights, [key]: e.target.value },
                        }))
                      }
                      className="w-24 border border-border rounded px-2.5 py-1.5 text-sm text-text bg-surface tabular-nums focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    />
                  </div>
                ))}
              </div>
            </Card>

            <Button type="submit" variant="primary" disabled={!sumOk || !thresholdOk}>
              Save settings
            </Button>
          </form>
        )
      ) : (
        <>
          {auditQuery.error && (
            <Card className="p-4 mb-4 border-risk-text/30 bg-risk-tint">
              <p className="text-sm text-risk-text">
                {auditQuery.error?.message || "Failed to load audit logs."}
              </p>
            </Card>
          )}
          <DataTable
            columns={auditColumns}
            data={auditQuery.data?.items ?? []}
            loading={auditQuery.isLoading}
            emptyTitle="No audit logs"
            meta={auditQuery.data?.meta}
            onPageChange={setAuditPage}
          />
        </>
      )}

      <ConfirmModal
        open={confirmSave}
        onClose={() => !saveMutation.isPending && setConfirmSave(false)}
        onConfirm={confirmAndSave}
        loading={saveMutation.isPending}
        title="Save platform settings?"
        description="Updated rubric weights, thresholds, and subscription prices take effect immediately."
        confirmLabel="Save settings"
      />
    </main>
  );
}
