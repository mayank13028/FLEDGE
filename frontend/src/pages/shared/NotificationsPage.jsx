import { CompanyLogo } from "../../components/domain/CompanyLogo";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, Card, EmptyState, Skeleton, useToast } from "../../components/ui";

const TABS = ["all", "unread"];

export default function NotificationsPage() {
  const [page, setPage] = useState(1);
  const [tab, setTab] = useState("all");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const notifQuery = useQuery({
    queryKey: ["notifications", "list", tab, page],
    queryFn: async () => {
      const params = `page=${page}&limit=20${tab === "unread" ? "&unread_only=true" : ""}`;
      const res = await api.get(`/notifications?${params}`);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta ?? null };
    },
  });

  const markReadMutation = useMutation({
    mutationFn: async (id) => {
      const res = await api.post(`/notifications/${id}/read`, {});
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
    onError: (err) => {
      toast({ message: err?.message || "Failed to mark notification read.", variant: "error" });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/notifications/read-all", {});
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
      toast({ message: "All notifications marked as read.", variant: "success" });
    },
    onError: (err) => {
      toast({ message: err?.message || "Failed to mark all read.", variant: "error" });
    },
  });

  const items = notifQuery.data?.items ?? [];
  const meta = notifQuery.data?.meta ?? null;
  const hasUnread = items.some((n) => !n.is_read);

  function handleTabChange(nextTab) {
    setTab(nextTab);
    setPage(1);
  }

  return (
    <main className="max-w-2xl mx-auto px-4 py-8">
      <div className="flex items-center justify-between gap-3 mb-6">
        <h1 className="text-2xl font-semibold text-text">Notifications</h1>
        {hasUnread && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => markAllMutation.mutate()}
            loading={markAllMutation.isPending}
          >
            Mark all read
          </Button>
        )}
      </div>

      <div className="flex gap-1 mb-6 border-b border-border-soft" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            onClick={() => handleTabChange(t)}
            className={`px-4 py-2.5 min-h-[44px] text-sm font-medium capitalize border-b-2 -mb-px transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
              tab === t
                ? "border-primary text-primary"
                : "border-transparent text-text-muted hover:text-text"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {notifQuery.error && (
        <Card className="p-4 mb-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm text-risk-text">
            {notifQuery.error?.message || "Failed to load notifications."}
          </p>
        </Card>
      )}

      {notifQuery.isLoading ? (
        <ul className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <li key={i} className="rounded-lg border border-border-soft p-4">
              <Skeleton className="h-4 w-3/4 mb-2" />
              <Skeleton className="h-3 w-24" />
            </li>
          ))}
        </ul>
      ) : items.length === 0 ? (
        <EmptyState
          title={tab === "unread" ? "No unread notifications" : "No notifications yet"}
          message={
            tab === "unread"
              ? "You are all caught up."
              : "Notifications about your account will appear here."
          }
        />
      ) : (
        <>
          <ul className="space-y-2">
            {items.map((notif) => (
              <li
                key={notif.id}
                className={`rounded-lg border p-4 flex gap-3 items-start ${
                  notif.is_read
                    ? "border-border-soft bg-surface"
                    : "border-primary bg-primary-tint"
                }`}
              >
                {!notif.is_read && (
                  <span
                    aria-label="Unread"
                    className="mt-1.5 h-2 w-2 rounded-full shrink-0 bg-primary"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-text leading-snug whitespace-pre-wrap break-words">
                    {notif.company_name && <CompanyLogo size="sm" name={notif.company_name} logoUrl={notif.logo_url} />} {notif.message}
                  </p>
                  <p className="text-xs text-text-muted mt-1">
                    {formatDate(notif.created_at)}
                  </p>
                </div>
                {!notif.is_read && (
                  <button
                    type="button"
                    disabled={markReadMutation.isPending}
                    onClick={() => markReadMutation.mutate(notif.id)}
                    aria-label="Mark as read"
                    className="shrink-0 text-xs font-medium text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded min-h-[36px] px-2"
                  >
                    Mark read
                  </button>
                )}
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
    </main>
  );
}
