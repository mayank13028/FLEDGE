import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, EmptyState, Field, Skeleton, useToast } from "../../components/ui";
import { ProgressBar } from "../../components/ui";

const RUBRIC_KEYS = ["traction", "team", "market", "funding_history", "future_planning", "product", "ask_realism"];

export default function AdminSettingsPage() {
  const [settings, setSettings] = useState(null);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditMeta, setAuditMeta] = useState(null);
  const [auditPage, setAuditPage] = useState(1);
  const [auditLoading, setAuditLoading] = useState(true);
  const { toast } = useToast();
  const abortRef = useRef(null);
  const auditAbortRef = useRef(null);

  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);

    api.get("/admin/settings").then(({ data, error: e }) => {
      if (ctrl.signal.aborted) return;
      if (e) { setError(e.message || "Failed to load settings."); return; }
      setSettings(data);
      setForm({
        premium_threshold: data.premium_threshold,
        monthly_price_inr: data.monthly_price_inr,
        annual_price_inr: data.annual_price_inr,
        rubric_weights: { ...data.rubric_weights },
      });
    }).finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, []);

  const loadAudit = useCallback(() => {
    if (auditAbortRef.current) auditAbortRef.current.abort();
    const ctrl = new AbortController();
    auditAbortRef.current = ctrl;
    setAuditLoading(true);

    api.get(`/admin/audit-logs?page=${auditPage}&limit=20`).then(({ data, meta: m, error: e }) => {
      if (ctrl.signal.aborted) return;
      if (!e) { setAuditLogs(data ?? []); setAuditMeta(m); }
    }).finally(() => { if (!ctrl.signal.aborted) setAuditLoading(false); });

    return () => ctrl.abort();
  }, [auditPage]);

  useEffect(() => { loadAudit(); }, [loadAudit]);

  function weightSum() {
    if (!form?.rubric_weights) return 0;
    return Object.values(form.rubric_weights).reduce((s, v) => s + (Number(v) || 0), 0);
  }

  async function handleSave() {
    if (Math.abs(weightSum() - 100) > 0.01) {
      toast({ message: `Rubric weights must sum to 100 (currently ${weightSum()}).`, variant: "error" }); return;
    }
    setSaving(true);
    const { data, error: e } = await api.put("/admin/settings", {
      premium_threshold: Number(form.premium_threshold),
      monthly_price_inr: Number(form.monthly_price_inr),
      annual_price_inr: Number(form.annual_price_inr),
      rubric_weights: Object.fromEntries(
        Object.entries(form.rubric_weights).map(([k, v]) => [k, Number(v)])
      ),
    });
    setSaving(false);
    if (e) { toast({ message: e.message || "Failed to save.", variant: "error" }); return; }
    setSettings(data);
    toast({ message: "Settings saved.", variant: "success" });
  }

  function setWeight(key, val) {
    setForm(f => ({ ...f, rubric_weights: { ...f.rubric_weights, [key]: val } }));
  }

  const sum = form ? weightSum() : 0;
  const sumOk = Math.abs(sum - 100) <= 0.01;

  return (
    <main className="max-w-3xl mx-auto px-4 py-8 space-y-10">
      <h1 className="text-2xl font-semibold text-text">Platform Settings</h1>

      {error && <p className="text-sm text-risk-text">{error}</p>}

      {loading || !form ? (
        <div className="space-y-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-12 w-full rounded" />)}
        </div>
      ) : (
        <section className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pt" className="text-xs text-text-muted block mb-1">Premium threshold (score)</label>
              <input id="pt" type="number" min={0} max={100} value={form.premium_threshold}
                onChange={e => setForm(f => ({ ...f, premium_threshold: e.target.value }))}
                className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
            </div>
            <div>
              <label htmlFor="mp" className="text-xs text-text-muted block mb-1">Monthly price (paise)</label>
              <input id="mp" type="number" min={0} value={form.monthly_price_inr}
                onChange={e => setForm(f => ({ ...f, monthly_price_inr: e.target.value }))}
                className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
            </div>
            <div>
              <label htmlFor="ap" className="text-xs text-text-muted block mb-1">Annual price (paise)</label>
              <input id="ap" type="number" min={0} value={form.annual_price_inr}
                onChange={e => setForm(f => ({ ...f, annual_price_inr: e.target.value }))}
                className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-medium text-text">Rubric weights</p>
              <span className={`text-xs font-medium ${sumOk ? "text-success-text" : "text-risk-text"}`}>
                Sum: {sum} / 100
              </span>
            </div>
            <div className="space-y-2">
              {RUBRIC_KEYS.map(key => (
                <div key={key} className="flex items-center gap-3">
                  <label htmlFor={`w-${key}`} className="text-xs text-text-muted w-32 capitalize shrink-0">
                    {key.replace(/_/g, " ")}
                  </label>
                  <input id={`w-${key}`} type="number" min={0} max={100}
                    value={form.rubric_weights[key] ?? ""}
                    onChange={e => setWeight(key, e.target.value)}
                    className="w-20 border border-border rounded px-2 py-1 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary" />
                </div>
              ))}
            </div>
          </div>

          <Button variant="primary" onClick={handleSave} loading={saving}>Save settings</Button>
        </section>
      )}

      {/* Audit logs */}
      <section>
        <h2 className="text-lg font-semibold text-text mb-4">Audit Log</h2>
        {auditLoading ? (
          <div className="space-y-3">
            {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-10 w-full rounded" />)}
          </div>
        ) : auditLogs.length === 0 ? (
          <EmptyState title="No audit logs" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse min-w-[500px]">
                <thead>
                  <tr className="border-b border-border-soft">
                    {["Date", "Actor", "Action", "Entity", "Entity ID"].map(h => (
                      <th key={h} className="text-left py-2 pr-4 text-text-muted font-medium">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {auditLogs.map(log => (
                    <tr key={log.id} className="border-b border-border-soft">
                      <td className="py-2 pr-4 text-text-muted text-xs">{formatDate(log.created_at)}</td>
                      <td className="py-2 pr-4 text-text">{log.actor_user_id}</td>
                      <td className="py-2 pr-4 text-text">{log.action}</td>
                      <td className="py-2 pr-4 text-text-muted text-xs capitalize">{log.entity}</td>
                      <td className="py-2 text-text-muted text-xs">{log.entity_id}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {auditMeta && auditMeta.totalPages > 1 && (
              <div className="flex items-center justify-between mt-4">
                <Button variant="secondary" size="sm" onClick={() => setAuditPage(p => Math.max(1, p - 1))} disabled={auditPage === 1}>Previous</Button>
                <span className="text-sm text-text-muted">Page {auditMeta.page} of {auditMeta.totalPages}</span>
                <Button variant="secondary" size="sm" onClick={() => setAuditPage(p => p + 1)} disabled={auditPage >= auditMeta.totalPages}>Next</Button>
              </div>
            )}
          </>
        )}
      </section>
    </main>
  );
}
