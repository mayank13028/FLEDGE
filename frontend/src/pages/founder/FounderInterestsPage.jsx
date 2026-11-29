import { CompanyLogo } from "../../components/domain/CompanyLogo";
import { founderInterestsQuery } from "../../lib/founderInterests";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, Check, X } from "lucide-react";
import { useLocation } from "react-router-dom";
import { clsx } from "clsx";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Skeleton,
  useToast,
} from "../../components/ui";
import { StatusBadge } from "../../components/domain";



const TABS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "accepted", label: "Accepted" },
  { id: "declined", label: "Declined" },
];

export default function FounderInterestsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [activeTab, setActiveTab] = useState("all");
  const [confirmAction, setConfirmAction] = useState(null); // { id, action: "accept" | "decline", orgName }

  const interestsQuery = useQuery(founderInterestsQuery(page));
  const { state } = useLocation();
  const selectedLetter = useRef(null);
  const focusedInterest = useRef(null);
  useEffect(() => {
    if (selectedLetter.current && focusedInterest.current !== state?.interestId) {
      selectedLetter.current.focus();
      focusedInterest.current = state.interestId;
    }
  }, [state?.interestId, interestsQuery.data]);

  const respondMutation = useMutation({
    mutationFn: async ({ id, action }) => {
      const res = await api.post(`/founder/interests/${id}/${action}`);
      if (res.error) throw res.error;
      return res.data;
    },
    onMutate: async ({ id, action }) => {
      const nextStatus = action === "accept" ? "accepted" : "declined";
      await queryClient.cancelQueries({ queryKey: ["founder", "interests", page] });
      const previous = queryClient.getQueryData(["founder", "interests", page]);
      queryClient.setQueryData(["founder", "interests", page], (old) => {
        if (!old) return old;
        return {
          ...old,
          items: old.items.map((item) =>
            item.id === id
              ? { ...item, status: nextStatus, responded_at: new Date().toISOString() }
              : item
          ),
        };
      });
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(["founder", "interests", page], ctx.previous);
      }
      setConfirmAction(null);
      toast(err?.message || "Could not update interest.", "error");
    },
    onSuccess: (data) => {
      setConfirmAction(null);
      queryClient.invalidateQueries({ queryKey: ["founder", "dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["founder", "connections"] });
      toast(
        data?.status === "accepted"
          ? "Interest accepted. Contact details are now shared in Connections."
          : "Interest declined.",
        "success"
      );
    },
  });

  if (interestsQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-5">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-10 w-72" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
    );
  }

  if (interestsQuery.error) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <Card className="p-6 flex flex-col items-start gap-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm font-medium text-risk-text">
            {interestsQuery.error.message || "Unable to load incoming interests."}
          </p>
          <Button variant="secondary" onClick={() => interestsQuery.refetch()}>
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const items = interestsQuery.data?.items ?? [];
  const meta = interestsQuery.data?.meta;
  const filtered =
    activeTab === "all"
      ? items
      : items.filter((item) => item.status === activeTab);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border-soft pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-text">
            Incoming Interests
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Review investor interest requests. Contact details are shared only
            when you accept.
          </p>
        </div>
        {meta && meta.total > 0 && (
          <span className="text-xs text-text-muted tabular-nums">
            {meta.total} total request{meta.total === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {/* Status tabs */}
      <div
        role="tablist"
        aria-label="Filter interests by status"
        className="flex flex-wrap gap-2"
      >
        {TABS.map((tab) => {
          const count =
            tab.id === "all"
              ? items.length
              : items.filter((i) => i.status === tab.id).length;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              className={clsx(
                "inline-flex items-center gap-2 rounded-md px-3.5 py-2 text-sm font-medium min-h-[44px] border transition-colors",
                active
                  ? "bg-primary text-white border-primary"
                  : "bg-surface text-text border-border hover:bg-surface-muted"
              )}
            >
              <span>{tab.label}</span>
              <span
                className={clsx(
                  "text-xs tabular-nums rounded-full px-1.5 py-0.5",
                  active ? "bg-white/20 text-white" : "bg-surface-muted text-text-muted"
                )}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            title={
              items.length === 0
                ? "No investor interests yet"
                : `No ${activeTab} interests on this page`
            }
            description={
              items.length === 0
                ? "Once your startup is live, verified investors can express interest here."
                : "Switch tabs or pages to view other requests."
            }
          />
        </Card>
      ) : (
        <div className="flex flex-col gap-4">
          {filtered.map((item) => {
            const orgName =
              item.investor?.organisation_name || "Verified Investor";
            const orgType = item.investor?.org_type;

            return (
              <article key={item.id} ref={item.id === state?.interestId ? selectedLetter : undefined} tabIndex={-1} aria-label={orgName} className="interest-letter">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <Building2
                        size={16}
                        className="text-primary shrink-0"
                        aria-hidden="true"
                      />
                      <h2 className="text-base font-semibold text-text">
                        {orgName}
                      </h2>
                      {orgType && (
                        <Badge className="uppercase">{orgType}</Badge>
                      )}
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="text-xs text-text-muted">
                      {item.company_name && <span className="inline-flex items-center gap-2"><CompanyLogo size="sm" name={item.company_name} logoUrl={item.logo_url} />{item.company_name}</span>} · Received {formatDate(item.created_at) ?? "—"}
                      {item.responded_at
                        ? ` · Responded ${formatDate(item.responded_at)}`
                        : ""}
                    </p>
                  </div>

                  {item.status === "pending" && (
                    <div className="flex items-center gap-2 shrink-0">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          setConfirmAction({
                            id: item.id,
                            action: "decline",
                            orgName,
                          })
                        }
                      >
                        <X size={15} aria-hidden="true" />
                        Decline
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          setConfirmAction({
                            id: item.id,
                            action: "accept",
                            orgName,
                          })
                        }
                      >
                        <Check size={15} aria-hidden="true" />
                        Accept
                      </Button>
                    </div>
                  )}
                </div>

                {item.message && (
                  <div className="letter-body text-sm text-text whitespace-pre-line">
                    {item.message}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Server pagination */}
      {meta && meta.totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Previous
          </Button>
          <span className="text-xs text-text-muted tabular-nums">
            Page {meta.page} of {meta.totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= meta.totalPages}
            onClick={() => setPage((p) => p + 1)}
          >
            Next
          </Button>
        </div>
      )}

      {/* Confirm Accept/Decline Modal */}
      <Modal
        open={Boolean(confirmAction)}
        onClose={() => {
          if (!respondMutation.isPending) setConfirmAction(null);
        }}
        title={
          confirmAction?.action === "accept"
            ? `Accept interest from ${confirmAction?.orgName}?`
            : `Decline interest from ${confirmAction?.orgName}?`
        }
        description={
          confirmAction?.action === "accept"
            ? "Accepting creates a connection and shares your name, email, and phone number with this investor."
            : "Declining is final for this interest request."
        }
        footer={
          <>
            <Button
              variant="secondary"
              disabled={respondMutation.isPending}
              onClick={() => setConfirmAction(null)}
            >
              Cancel
            </Button>
            <Button
              variant={confirmAction?.action === "accept" ? "primary" : "secondary"}
              loading={respondMutation.isPending}
              onClick={() =>
                confirmAction &&
                respondMutation.mutate({
                  id: confirmAction.id,
                  action: confirmAction.action,
                })
              }
            >
              {confirmAction?.action === "accept"
                ? "Confirm Accept"
                : "Confirm Decline"}
            </Button>
          </>
        }
      >
        <p className="text-sm text-text">
          {confirmAction?.action === "accept"
            ? "You will also receive the investor's contact details in your Connections tab."
            : "The investor will be notified that their request was declined."}
        </p>
      </Modal>
    </div>
  );
}
