import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/api";
import { formatDate, formatInrPaise } from "../../lib/format";
import { Button, Card, EmptyState, Modal, Skeleton, useToast } from "../../components/ui";

export default function SubscriptionPage() {
  const [sub, setSub] = useState(null);
  const [plans, setPlans] = useState([]);
  const [history, setHistory] = useState([]);
  const [historyMeta, setHistoryMeta] = useState(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { toast } = useToast();
  const abortRef = useRef(null);

  const load = useCallback(() => {
    if (abortRef.current) abortRef.current.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setLoading(true);
    setError(null);

    Promise.all([
      api.get("/subscriptions/me"),
      api.get("/plans"),
      api.get(`/subscriptions/history?page=${historyPage}&limit=10`),
    ]).then(([subRes, plansRes, histRes]) => {
      if (ctrl.signal.aborted) return;
      if (subRes.error && subRes.error.code !== "NOT_FOUND") {
        setError(subRes.error.message || "Failed to load subscription.");
      } else {
        setSub(subRes.data);
      }
      setPlans(plansRes.data ?? []);
      setHistory(histRes.data ?? []);
      setHistoryMeta(histRes.meta);
    }).finally(() => { if (!ctrl.signal.aborted) setLoading(false); });

    return () => ctrl.abort();
  }, [historyPage]);

  useEffect(() => { load(); }, [load]);

  return (
    <main className="max-w-2xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-2xl font-semibold text-text">Subscription</h1>

      {error && <p className="text-sm text-risk-text">{error}</p>}

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-lg" />
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
      ) : (
        <>
          <CurrentPlanCard sub={sub} onRefresh={load} toast={toast} />

          {(!sub?.is_active) && plans.length > 0 && (
            <PlanPicker plans={plans} onCheckout={load} toast={toast} />
          )}

          {/* Payment history */}
          <section>
            <h2 className="text-lg font-semibold text-text mb-3">Payment History</h2>
            {history.length === 0 ? (
              <EmptyState title="No payments yet" message="Completed payments will appear here." />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse min-w-[400px]">
                    <thead>
                      <tr className="border-b border-border-soft">
                        <th className="text-left py-2 pr-4 text-text-muted font-medium">Date</th>
                        <th className="text-left py-2 pr-4 text-text-muted font-medium">Plan</th>
                        <th className="text-left py-2 pr-4 text-text-muted font-medium">Amount</th>
                        <th className="text-left py-2 text-text-muted font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map(p => (
                        <tr key={p.id} className="border-b border-border-soft">
                          <td className="py-2 pr-4 text-text">{formatDate(p.created_at)}</td>
                          <td className="py-2 pr-4 text-text capitalize">{p.subscription?.plan ?? "—"}</td>
                          <td className="py-2 pr-4 text-text">{formatInrPaise(p.amount) ?? "—"}</td>
                          <td className="py-2 text-text capitalize">{p.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {historyMeta && historyMeta.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4">
                    <Button variant="secondary" size="sm" onClick={() => setHistoryPage(p => Math.max(1, p - 1))} disabled={historyPage === 1}>Previous</Button>
                    <span className="text-sm text-text-muted">Page {historyMeta.page} of {historyMeta.totalPages}</span>
                    <Button variant="secondary" size="sm" onClick={() => setHistoryPage(p => p + 1)} disabled={historyPage >= historyMeta.totalPages}>Next</Button>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}

function CurrentPlanCard({ sub, onRefresh, toast }) {
  const [cancelling, setCancelling] = useState(false);
  const [showCancel, setShowCancel] = useState(false);

  async function handleCancel() {
    setCancelling(true);
    const { error } = await api.post("/subscriptions/cancel", {});
    setCancelling(false);
    setShowCancel(false);
    if (error) { toast({ message: error.message || "Could not cancel.", variant: "error" }); return; }
    toast({ message: "Renewal cancelled. Access continues until expiry.", variant: "success" });
    onRefresh();
  }

  if (!sub || sub.plan === "free") {
    return (
      <Card>
        <p className="text-text font-medium mb-1">No active subscription</p>
        <p className="text-sm text-text-muted">Choose a plan below to access Premium startups.</p>
      </Card>
    );
  }

  return (
    <Card style={{ borderColor: "var(--premium)", borderWidth: "1px" }}>
      <div className="flex flex-wrap justify-between gap-3">
        <div>
          <p className="text-xs text-text-muted uppercase tracking-wide mb-1">Current plan</p>
          <p className="text-xl font-semibold text-ink capitalize">{sub.plan}</p>
          {sub.end_date && (
            <p className="text-sm text-text-muted mt-1">
              {sub.is_active ? "Renews" : "Expired"} {formatDate(sub.end_date)}
              {sub.days_left > 0 && ` · ${sub.days_left} days left`}
            </p>
          )}
          {sub.renewal_cancelled && (
            <p className="text-xs text-text-muted mt-1">Renewal cancelled — access until expiry.</p>
          )}
        </div>
        <div>
          {sub.is_active && !sub.renewal_cancelled && (
            <Button variant="ghost" size="sm" onClick={() => setShowCancel(true)}>Cancel renewal</Button>
          )}
          {(!sub.is_active || sub.renewal_cancelled) && (
            <span className="text-xs text-text-muted">Select a plan below to renew.</span>
          )}
        </div>
      </div>

      <Modal open={showCancel} onClose={() => setShowCancel(false)} title="Cancel renewal?">
        <p className="text-sm text-text mb-4">
          Your access continues until {formatDate(sub.end_date)}. You will not be charged again.
        </p>
        <div className="flex gap-3 justify-end">
          <Button variant="ghost" onClick={() => setShowCancel(false)}>Keep subscription</Button>
          <Button variant="secondary" onClick={handleCancel} loading={cancelling}>Cancel renewal</Button>
        </div>
      </Modal>
    </Card>
  );
}

function PlanPicker({ plans, onCheckout, toast }) {
  const [selected, setSelected] = useState(null);
  const [checking, setChecking] = useState(false);
  const [checkoutData, setCheckoutData] = useState(null);
  const [confirming, setConfirming] = useState(false);

  async function handleCheckout() {
    if (!selected) return;
    setChecking(true);
    const { data, error } = await api.post("/subscriptions/checkout", { plan: selected });
    setChecking(false);
    if (error) { toast({ message: error.message || "Checkout failed.", variant: "error" }); return; }
    setCheckoutData(data);
  }

  async function handleMockConfirm() {
    if (!checkoutData) return;
    setConfirming(true);
    const { error } = await api.post("/payments/mock-confirm", { order_id: checkoutData.order_id });
    setConfirming(false);
    if (error) { toast({ message: error.message || "Payment confirmation failed.", variant: "error" }); return; }
    toast({ message: "Payment confirmed. Subscription is now active.", variant: "success" });
    setCheckoutData(null);
    setSelected(null);
    onCheckout();
  }

  return (
    <section>
      <h2 className="text-lg font-semibold text-text mb-3">Choose a Plan</h2>
      <div className="grid gap-3 sm:grid-cols-2 mb-4">
        {plans.map(plan => (
          <button
            key={plan.plan}
            onClick={() => setSelected(plan.plan)}
            aria-pressed={selected === plan.plan}
            className={`text-left rounded-lg border p-4 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              selected === plan.plan ? "border-primary bg-primary-tint" : "border-border-soft hover:border-border"
            }`}
          >
            <p className="font-semibold text-text capitalize mb-1">{plan.plan}</p>
            <p className="text-lg font-bold text-ink">
              {formatInrPaise(plan.amount)}
              <span className="text-sm font-normal text-text-muted">/{plan.plan === "annual" ? "yr" : "mo"}</span>
            </p>
            {plan.features && plan.features.length > 0 && (
              <ul className="mt-2 space-y-0.5">
                {plan.features.map((f, i) => <li key={i} className="text-xs text-text-muted">{f}</li>)}
              </ul>
            )}
          </button>
        ))}
      </div>

      {!checkoutData ? (
        <Button variant="primary" onClick={handleCheckout} disabled={!selected} loading={checking}>
          Proceed to checkout
        </Button>
      ) : (
        <Card className="mt-4">
          <p className="text-sm text-text mb-1 font-medium">Order created</p>
          <p className="text-xs text-text-muted mb-1">Order ID: <span className="font-mono">{checkoutData.order_id}</span></p>
          <p className="text-xs text-text-muted mb-4">Amount: {formatInrPaise(checkoutData.amount)}</p>
          <div className="flex gap-3 flex-wrap">
            <Button variant="cta" onClick={handleMockConfirm} loading={confirming}>Confirm payment (mock)</Button>
            <Button variant="ghost" onClick={() => setCheckoutData(null)}>Cancel</Button>
          </div>
          <p className="text-xs text-text-muted mt-3">
            In production, complete payment via Razorpay. Mock confirm is only available in test mode.
          </p>
        </Card>
      )}
    </section>
  );
}
