import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Crown } from "lucide-react";
import { api } from "../../lib/api";
import { formatDate, formatInrPaise } from "../../lib/format";
import { Button, Card, EmptyState, Modal, Skeleton, useToast } from "../../components/ui";

const RAZORPAY_SCRIPT_URL = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpayScript() {
  if (typeof window !== "undefined" && window.Razorpay) {
    return Promise.resolve();
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_URL}"]`);
    if (existing) {
      if (window.Razorpay) {
        resolve();
        return;
      }
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Failed to load Razorpay checkout.")), { once: true });
      return;
    }
    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_URL;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error("Failed to load Razorpay checkout."));
    };
    document.body.appendChild(script);
  });
}

export default function SubscriptionPage() {
  const [historyPage, setHistoryPage] = useState(1);
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [checkoutBusy, setCheckoutBusy] = useState(false);
  const [checkoutSuccess, setCheckoutSuccess] = useState(null);
  const [checkoutError, setCheckoutError] = useState(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const subQuery = useQuery({
    queryKey: ["subscription", "me"],
    queryFn: async () => {
      const res = await api.get("/subscriptions/me");
      if (res.error) {
        if (res.error.code === "NOT_FOUND") return { plan: "free", is_active: false };
        throw res.error;
      }
      return res.data;
    },
  });

  const plansQuery = useQuery({
    queryKey: ["plans"],
    queryFn: async () => {
      const res = await api.get("/plans");
      if (res.error) throw res.error;
      return res.data ?? [];
    },
  });

  const historyQuery = useQuery({
    queryKey: ["subscription", "history", historyPage],
    queryFn: async () => {
      const res = await api.get(`/subscriptions/history?page=${historyPage}&limit=10`);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta ?? null };
    },
  });

  function invalidateAll() {
    queryClient.invalidateQueries({ queryKey: ["subscription"] });
    queryClient.invalidateQueries({ queryKey: ["startups"] });
    queryClient.invalidateQueries({ queryKey: ["startup"] });
    queryClient.invalidateQueries({ queryKey: ["investor", "dashboard"] });
  }

  const cancelMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/subscriptions/cancel", {});
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => {
      setShowCancelModal(false);
      toast({ message: "Renewal cancelled. Access continues until expiry.", variant: "success" });
      invalidateAll();
    },
    onError: (err) => {
      toast({ message: err?.message || "Could not cancel renewal.", variant: "error" });
    },
  });

  async function handleCheckout(plan) {
    setCheckoutError(null);
    setCheckoutSuccess(null);
    setCheckoutBusy(true);

    try {
      const checkoutRes = await api.post("/subscriptions/checkout", { plan });
      if (checkoutRes.error) {
        throw new Error(checkoutRes.error.message || "Checkout failed.");
      }
      const { order_id, key_id, amount, currency } = checkoutRes.data ?? {};
      if (!order_id) {
        throw new Error("Invalid checkout response from server.");
      }

      if (order_id.startsWith("mock_")) {
        const confirmRes = await api.post("/payments/mock-confirm", { order_id });
        if (confirmRes.error) {
          throw new Error(confirmRes.error.message || "Payment confirmation failed.");
        }
        invalidateAll();
        setCheckoutSuccess({ plan });
        toast({ message: "Subscription activated.", variant: "success" });
        setCheckoutBusy(false);
        return;
      }

      await loadRazorpayScript();
      if (typeof window.Razorpay !== "function") {
        throw new Error("Razorpay checkout is unavailable.");
      }

      const rzp = new window.Razorpay({
        key: key_id,
        order_id,
        amount,
        currency: currency || "INR",
        name: "FLEDGE",
        description: `${plan === "annual" ? "Annual" : "Monthly"} Premium Subscription`,
        handler: async (response) => {
          try {
            const verifyRes = await api.post("/payments/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            if (verifyRes.error) {
              throw new Error(verifyRes.error.message || "Payment verification failed.");
            }
            invalidateAll();
            setCheckoutSuccess({ plan });
            toast({ message: "Subscription activated.", variant: "success" });
          } catch (err) {
            const msg = err?.message || "Payment verification failed.";
            setCheckoutError(msg);
            toast({ message: msg, variant: "error" });
          } finally {
            setCheckoutBusy(false);
          }
        },
        modal: {
          ondismiss: () => {
            setCheckoutBusy(false);
          },
        },
      });

      rzp.on("payment.failed", (resp) => {
        const msg = resp?.error?.description || "Payment failed. No charge was completed.";
        setCheckoutError(msg);
        toast({ message: msg, variant: "error" });
        setCheckoutBusy(false);
      });

      rzp.open();
    } catch (err) {
      const msg = err?.message || "Unable to start checkout.";
      setCheckoutError(msg);
      toast({ message: msg, variant: "error" });
      setCheckoutBusy(false);
    }
  }

  const sub = subQuery.data;
  const plans = plansQuery.data ?? [];
  const paidPlans = plans.filter((p) => p.plan === "monthly" || p.plan === "annual");
  const selectedPlanObj = paidPlans.find((p) => p.plan === billingCycle) ?? paidPlans[0] ?? null;
  const history = historyQuery.data?.items ?? [];
  const historyMeta = historyQuery.data?.meta ?? null;
  const isLoading = subQuery.isLoading || plansQuery.isLoading;

  return (
    <main className="max-w-3xl mx-auto px-4 py-8 space-y-8 text-ink">
      <div className="flex items-center gap-2.5">
        <Crown className="w-5 h-5 text-ink" aria-hidden="true" />
        <h1 className="text-2xl font-semibold text-ink">Subscription</h1>
      </div>

      {subQuery.error && (
        <Card className="p-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm text-risk-text">
            {subQuery.error?.message || "Failed to load subscription details."}
          </p>
        </Card>
      )}

      {checkoutSuccess && (
        <Card className="p-4 border-success-text/40 bg-success-tint flex items-start gap-3" role="status">
          <CheckCircle2 className="w-5 h-5 text-success-text shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <p className="text-sm font-semibold text-success-text">
              Subscription active ({checkoutSuccess.plan})
            </p>
            <p className="text-xs text-ink mt-0.5">
              Premium startup profiles and filters are now unlocked.
            </p>
          </div>
        </Card>
      )}

      {checkoutError && (
        <Card className="p-4 border-risk-text/30 bg-risk-tint" role="alert">
          <p className="text-sm text-risk-text">{checkoutError}</p>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-4">
          <Skeleton className="h-32 w-full rounded-lg" />
          <Skeleton className="h-48 w-full rounded-lg" />
        </div>
      ) : (
        <>
          {/* Current status */}
          {!sub || sub.plan === "free" ? (
            <Card className="p-5">
              <p className="font-semibold text-ink mb-1">Free tier</p>
              <p className="text-sm text-text-muted">
                You currently have access to Normal-tier startups. Upgrade to Premium to unlock all curated startups.
              </p>
            </Card>
          ) : (
            <Card className="p-5 bg-premium-tint" style={{ borderColor: "var(--premium)", borderWidth: "1px" }}>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-medium text-text-muted uppercase tracking-wide mb-1">
                    Current plan
                  </p>
                  <p className="text-xl font-semibold text-ink capitalize">{sub.plan}</p>
                  {sub.end_date && (
                    <p className="text-sm text-ink mt-1">
                      {sub.is_active ? "Valid until" : "Expired on"} {formatDate(sub.end_date)}
                      {sub.days_left > 0 && ` · ${sub.days_left} days left`}
                    </p>
                  )}
                  {sub.renewal_cancelled && (
                    <p className="text-xs text-text-muted mt-1">
                      Renewal cancelled — access continues until expiry.
                    </p>
                  )}
                </div>

                {sub.is_active && !sub.renewal_cancelled && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setShowCancelModal(true)}
                  >
                    Cancel renewal
                  </Button>
                )}
              </div>
            </Card>
          )}

          {/* Plan picker with monthly / annual toggle */}
          {paidPlans.length > 0 && (
            <section aria-labelledby="plans-heading">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <h2 id="plans-heading" className="text-lg font-semibold text-ink">
                  {sub?.is_active ? "Renew or switch plan" : "Choose a plan"}
                </h2>

                {paidPlans.length > 1 && (
                  <div
                    className="inline-flex rounded-lg border border-border p-1 bg-surface-muted"
                    role="group"
                    aria-label="Billing cycle"
                  >
                    {paidPlans.map((p) => (
                      <button
                        key={p.plan}
                        type="button"
                        aria-pressed={billingCycle === p.plan}
                        onClick={() => setBillingCycle(p.plan)}
                        className={`px-3.5 py-1.5 min-h-[36px] text-xs font-medium rounded-md capitalize transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                          billingCycle === p.plan
                            ? "bg-primary text-surface"
                            : "text-ink hover:bg-surface"
                        }`}
                      >
                        {p.plan}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {selectedPlanObj && (
                <Card className="p-5 bg-surface" style={{ borderColor: "var(--premium)", borderWidth: "1px" }}>
                  <div className="flex flex-wrap items-baseline justify-between gap-3 mb-3">
                    <div>
                      <p className="text-base font-semibold text-ink capitalize">
                        Premium {selectedPlanObj.plan}
                      </p>
                      <p className="text-2xl font-bold text-ink mt-1">
                        {formatInrPaise(selectedPlanObj.amount)}
                        <span className="text-sm font-normal text-text-muted">
                          /{selectedPlanObj.plan === "annual" ? "year" : "month"}
                        </span>
                      </p>
                    </div>

                    <Button
                      variant="primary"
                      loading={checkoutBusy}
                      disabled={checkoutBusy}
                      onClick={() => handleCheckout(selectedPlanObj.plan)}
                    >
                      {sub?.is_active ? `Renew (${selectedPlanObj.plan})` : `Subscribe (${selectedPlanObj.plan})`}
                    </Button>
                  </div>

                  {Array.isArray(selectedPlanObj.features) && selectedPlanObj.features.length > 0 && (
                    <ul className="space-y-1.5 pt-3 border-t border-border-soft">
                      {selectedPlanObj.features.map((feat, idx) => (
                        <li key={idx} className="text-sm text-text">
                          • {feat}
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              )}
            </section>
          )}

          {/* Payment history */}
          <section aria-labelledby="history-heading">
            <h2 id="history-heading" className="text-lg font-semibold text-ink mb-3">
              Payment History
            </h2>
            {historyQuery.error ? (
              <p className="text-sm text-risk-text">
                {historyQuery.error?.message || "Failed to load payment history."}
              </p>
            ) : history.length === 0 ? (
              <EmptyState title="No payments yet" message="Completed payments will appear here." />
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border border-border-soft">
                  <table className="w-full text-sm border-collapse min-w-[440px]">
                    <thead>
                      <tr className="border-b border-border-soft bg-surface-muted">
                        <th className="text-left py-2.5 px-3 text-text-muted font-medium">Date</th>
                        <th className="text-left py-2.5 px-3 text-text-muted font-medium">Plan</th>
                        <th className="text-left py-2.5 px-3 text-text-muted font-medium">Amount</th>
                        <th className="text-left py-2.5 px-3 text-text-muted font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.map((p) => (
                        <tr key={p.id} className="border-b border-border-soft last:border-b-0">
                          <td className="py-2.5 px-3 text-ink">{formatDate(p.created_at)}</td>
                          <td className="py-2.5 px-3 text-ink capitalize">{p.subscription?.plan ?? "—"}</td>
                          <td className="py-2.5 px-3 text-ink">{formatInrPaise(p.amount) ?? "—"}</td>
                          <td className="py-2.5 px-3 text-ink capitalize">{p.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {historyMeta && historyMeta.totalPages > 1 && (
                  <div className="flex items-center justify-between mt-4">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                      disabled={historyPage === 1}
                    >
                      Previous
                    </Button>
                    <span className="text-sm text-text-muted">
                      Page {historyMeta.page} of {historyMeta.totalPages}
                    </span>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setHistoryPage((p) => p + 1)}
                      disabled={historyPage >= historyMeta.totalPages}
                    >
                      Next
                    </Button>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}

      <Modal
        open={showCancelModal}
        onClose={() => !cancelMutation.isPending && setShowCancelModal(false)}
        title="Cancel subscription renewal?"
      >
        <p className="text-sm text-text mb-5">
          Your Premium access continues until {formatDate(sub?.end_date)}. You will not be charged again.
        </p>
        <div className="flex justify-end gap-3">
          <Button
            variant="ghost"
            onClick={() => setShowCancelModal(false)}
            disabled={cancelMutation.isPending}
          >
            Keep subscription
          </Button>
          <Button
            variant="secondary"
            loading={cancelMutation.isPending}
            onClick={() => cancelMutation.mutate()}
          >
            Confirm cancel
          </Button>
        </div>
      </Modal>
    </main>
  );
}
