import { CompanyLogo } from "../../components/domain/CompanyLogo";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, Card, EmptyState, Modal, Skeleton, useToast } from "../../components/ui";
import { StatusBadge } from "../../components/domain";

const TABS = ["all", "pending", "accepted", "declined"];

export default function InvestorInterestsPage() {
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState("all");
  const [withdrawTarget, setWithdrawTarget] = useState(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const interestsQuery = useQuery({
    queryKey: ["investor", "interests", page],
    queryFn: async () => {
      const res = await api.get(`/investor/interests?page=${page}&limit=20`);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta ?? null };
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: async (startupId) => {
      const res = await api.delete(`/startups/${startupId}/interest`);
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: (_data, startupId) => {
      toast({ message: "Interest withdrawn.", variant: "success" });
      setWithdrawTarget(null);
      queryClient.invalidateQueries({ queryKey: ["investor", "interests"] });
      queryClient.invalidateQueries({ queryKey: ["startup", String(startupId)] });
      queryClient.invalidateQueries({ queryKey: ["investor", "dashboard"] });
    },
    onError: (err) => {
      toast({ message: err?.message || "Failed to withdraw interest.", variant: "error" });
    },
  });

  const items = interestsQuery.data?.items ?? [];
  const meta = interestsQuery.data?.meta ?? null;
  const visible = tab === "all" ? items : items.filter((i) => i.status === tab);

  return (
    <main className="max-w-3xl mx-auto px-4 py-8 text-ink">
      <h1 className="text-2xl font-semibold text-ink mb-6">My Interests</h1>

      <div className="flex gap-1 mb-6 border-b border-border-soft" role="tablist" aria-label="Filter interests by status">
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
                : "border-transparent text-text-muted hover:text-ink"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {interestsQuery.error && (
        <Card className="p-4 mb-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm text-risk-text">
            {interestsQuery.error?.message || "Failed to load interests."}
          </p>
        </Card>
      )}

      {interestsQuery.isLoading ? (
        <ul className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <li key={i} className="rounded-lg border border-border-soft p-4">
              <Skeleton className="h-5 w-48 mb-2" />
              <Skeleton className="h-4 w-32" />
            </li>
          ))}
        </ul>
      ) : visible.length === 0 ? (
        <EmptyState
          title={tab === "all" ? "No interests yet" : `No ${tab} interests`}
          message={
            tab === "all"
              ? "Interests you express on startups will appear here."
              : `You have no ${tab} interests on this page.`
          }
          action={
            tab === "all" ? (
              <Link to="/startups">
                <Button variant="primary" size="sm">Browse startups</Button>
              </Link>
            ) : null
          }
        />
      ) : (
        <>
          <ul className="space-y-3">
            {visible.map((item) => (
              <li
                key={item.id}
                className="rounded-lg border border-border-soft bg-surface p-4 flex flex-col gap-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Link
                    to={`/startups/${item.startup_id}`}
                    className="text-sm font-semibold text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                  >
                    <CompanyLogo size="sm" name={item.company_name} logoUrl={item.logo_url} /> {item.company_name || `Startup #${item.startup_id}`}
                  </Link>
                  <StatusBadge status={item.status} />
                </div>

                {item.message ? (
                  <p className="text-sm text-text whitespace-pre-wrap break-words">
                    {item.message}
                  </p>
                ) : (
                  <p className="text-sm text-text-muted italic">No message sent.</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap gap-4 text-xs text-text-muted">
                    <span>Sent {formatDate(item.created_at)}</span>
                    {item.responded_at && (
                      <span>Responded {formatDate(item.responded_at)}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      to={`/startups/${item.startup_id}`}
                      className="text-xs font-medium text-primary hover:underline px-2 py-1.5 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                    >
                      View startup
                    </Link>
                    {item.status === "pending" && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setWithdrawTarget(item)}
                      >
                        Withdraw
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between mt-6">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                Previous
              </Button>
              <span className="text-sm text-text-muted">
                Page {meta.page} of {meta.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setPage((p) => p + 1)}
                disabled={page >= meta.totalPages}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}

      <Modal
        open={Boolean(withdrawTarget)}
        onClose={() => !withdrawMutation.isPending && setWithdrawTarget(null)}
        title="Withdraw interest?"
      >
        <p className="text-sm text-text mb-5">
          This will withdraw your pending interest for Startup #{withdrawTarget?.startup_id}.
        </p>
        <div className="flex justify-end gap-3">
          <Button
            variant="ghost"
            onClick={() => setWithdrawTarget(null)}
            disabled={withdrawMutation.isPending}
          >
            Cancel
          </Button>
          <Button
            variant="secondary"
            loading={withdrawMutation.isPending}
            onClick={() => withdrawTarget && withdrawMutation.mutate(withdrawTarget.startup_id)}
          >
            Confirm withdraw
          </Button>
        </div>
      </Modal>
    </main>
  );
}
