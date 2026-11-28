import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, Card, ConfirmModal, DataTable, useToast } from "../../components/ui";

const RESOLUTION_OPTS = ["reviewed", "actioned", "dismissed"];

export default function AdminReportsPage() {
  const [page, setPage] = useState(1);
  const [resolving, setResolving] = useState(null); // { id, status }
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const reportsQuery = useQuery({
    queryKey: ["admin", "reports", page],
    queryFn: async () => {
      const res = await api.get(`/admin/reports?page=${page}&limit=20`);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta ?? null };
    },
  });

  const resolveMutation = useMutation({
    mutationFn: async ({ id, status }) => {
      const res = await api.post(`/admin/reports/${id}/resolve`, { status });
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => {
      toast({ message: "Report resolved.", variant: "success" });
      setResolving(null);
      queryClient.invalidateQueries({ queryKey: ["admin", "reports"] });
    },
    onError: (err) => {
      toast({ message: err?.message || "Failed to resolve report.", variant: "error" });
    },
  });

  const columns = [
    {
      key: "reason",
      header: "Reason",
      render: (r) => (
        <div className="max-w-md">
          <p className="text-sm text-text whitespace-pre-wrap break-words">{r.reason}</p>
          <p className="text-xs text-text-muted mt-1">
            Reporter #{r.reporter_user_id}
            {r.target_startup_id ? ` · Startup #${r.target_startup_id}` : ""}
            {r.target_user_id ? ` · User #${r.target_user_id}` : ""}
          </p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <span
          className={`text-xs font-medium px-2 py-0.5 rounded capitalize ${
            r.status === "open"
              ? "bg-primary-tint text-primary"
              : r.status === "actioned"
              ? "bg-success-tint text-success-text"
              : "bg-surface-muted text-text-muted"
          }`}
        >
          {r.status}
        </span>
      ),
    },
    {
      key: "created_at",
      header: "Submitted",
      render: (r) => <span className="text-xs text-text-muted">{formatDate(r.created_at)}</span>,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (r) =>
        r.status === "open" ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setResolving({ id: r.id, status: "reviewed" })}
          >
            Resolve
          </Button>
        ) : (
          <span className="text-xs text-text-muted">Closed</span>
        ),
    },
  ];

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">Reports Queue</h1>

      {reportsQuery.error && (
        <Card className="p-4 mb-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm text-risk-text">
            {reportsQuery.error?.message || "Failed to load reports."}
          </p>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={reportsQuery.data?.items ?? []}
        loading={reportsQuery.isLoading}
        emptyTitle="No reports"
        meta={reportsQuery.data?.meta}
        onPageChange={setPage}
      />

      <ConfirmModal
        open={Boolean(resolving)}
        onClose={() => !resolveMutation.isPending && setResolving(null)}
        onConfirm={() => resolving && resolveMutation.mutate(resolving)}
        loading={resolveMutation.isPending}
        title="Resolve report?"
        description="Choose the final resolution status for this report."
        confirmLabel="Confirm resolution"
      >
        {resolving && (
          <div>
            <label htmlFor="resolution" className="text-xs font-medium text-text block mb-1">
              Resolution status
            </label>
            <select
              id="resolution"
              value={resolving.status}
              onChange={(e) => setResolving((r) => ({ ...r, status: e.target.value }))}
              className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {RESOLUTION_OPTS.map((o) => (
                <option key={o} value={o} className="capitalize">
                  {o}
                </option>
              ))}
            </select>
          </div>
        )}
      </ConfirmModal>
    </main>
  );
}
