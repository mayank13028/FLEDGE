import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { fetchProtectedFileBlobUrl, formatDate, isProtectedFilePath } from "../../lib/format";
import { Button, Card, ConfirmModal, DataTable, Modal, Skeleton, useToast } from "../../components/ui";
import { StatusBadge } from "../../components/domain";

const TABS = ["pending", "all"];
const STATUS_OPTS = ["pending", "approved", "rejected"];

export default function AdminInvestorsPage() {
  const [tab, setTab] = useState("pending");
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null); // { type: "approve"|"reject", id, name }
  const [rejectReason, setRejectReason] = useState("");
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const listQuery = useQuery({
    queryKey: ["admin", "investors", tab, page, statusFilter],
    queryFn: async () => {
      const base = tab === "pending" ? "/admin/investors/pending" : "/admin/investors";
      const statusQ = tab === "all" && statusFilter ? `&status=${statusFilter}` : "";
      const res = await api.get(`${base}?page=${page}&limit=20${statusQ}`);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta ?? null };
    },
  });

  const detailQuery = useQuery({
    queryKey: ["admin", "investor", selectedId],
    enabled: selectedId != null,
    queryFn: async () => {
      const res = await api.get(`/admin/investors/${selectedId}`);
      if (res.error) throw res.error;
      return res.data;
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (id) => {
      const res = await api.post(`/admin/investors/${id}/approve`, {});
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => {
      toast({ message: "Investor approved.", variant: "success" });
      setConfirmAction(null);
      setSelectedId(null);
      queryClient.invalidateQueries({ queryKey: ["admin", "investors"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "investor"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "stats"] });
    },
    onError: (err) => {
      toast({ message: err?.message || "Could not approve investor.", variant: "error" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, reason }) => {
      const body = reason ? { reason } : {};
      const res = await api.post(`/admin/investors/${id}/reject`, body);
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => {
      toast({ message: "Investor rejected. Notification sent.", variant: "success" });
      setConfirmAction(null);
      setRejectReason("");
      setSelectedId(null);
      queryClient.invalidateQueries({ queryKey: ["admin", "investors"] });
      queryClient.invalidateQueries({ queryKey: ["admin", "investor"] });
    },
    onError: (err) => {
      toast({ message: err?.message || "Could not reject investor.", variant: "error" });
    },
  });

  function handleTabChange(next) {
    setTab(next);
    setPage(1);
  }

  const columns = [
    {
      key: "organisation_name",
      header: "Organisation",
      render: (inv) => (
        <div>
          <p className="font-medium text-text">{inv.organisation_name || "—"}</p>
          <p className="text-xs text-text-muted">{inv.contact_person || "—"}</p>
        </div>
      ),
    },
    {
      key: "org_type",
      header: "Type",
      render: (inv) => <span className="capitalize">{inv.org_type || "—"}</span>,
    },
    {
      key: "verification_status",
      header: "Status",
      render: (inv) => <StatusBadge status={inv.verification_status} />,
    },
    {
      key: "actions",
      header: "",
      align: "right",
      render: (inv) => (
        <Button variant="secondary" size="sm" onClick={() => setSelectedId(inv.id)}>
          Review
        </Button>
      ),
    },
  ];

  const investor = detailQuery.data;

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">Investor Verification</h1>

      <div className="flex gap-1 mb-4 border-b border-border-soft" role="tablist">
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
            {t === "pending" ? "Pending queue" : "All investors"}
          </button>
        ))}
      </div>

      {tab === "all" && (
        <div className="mb-4 max-w-xs">
          <label htmlFor="status-filter" className="text-xs text-text-muted block mb-1">
            Status filter
          </label>
          <select
            id="status-filter"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <option value="">All statuses</option>
            {STATUS_OPTS.map((s) => (
              <option key={s} value={s} className="capitalize">
                {s}
              </option>
            ))}
          </select>
        </div>
      )}

      {listQuery.error && (
        <Card className="p-4 mb-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm text-risk-text">
            {listQuery.error?.message || "Failed to load investors."}
          </p>
        </Card>
      )}

      <DataTable
        columns={columns}
        data={listQuery.data?.items ?? []}
        loading={listQuery.isLoading}
        emptyTitle={tab === "pending" ? "No pending verifications" : "No investors found"}
        meta={listQuery.data?.meta}
        onPageChange={setPage}
      />

      {/* Detail Modal */}
      <Modal
        open={selectedId != null}
        onClose={() => setSelectedId(null)}
        title="Investor Review"
      >
        {detailQuery.isLoading || !investor ? (
          <div className="space-y-3 py-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-64" />
            <Skeleton className="h-4 w-40" />
          </div>
        ) : detailQuery.error ? (
          <p className="text-sm text-risk-text">
            {detailQuery.error?.message || "Failed to load investor details."}
          </p>
        ) : (
          <div className="space-y-4">
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
              <dt className="text-text-muted">Organisation</dt>
              <dd className="text-text font-medium">{investor.organisation_name || "—"}</dd>
              <dt className="text-text-muted">Type</dt>
              <dd className="text-text font-medium capitalize">{investor.org_type || "—"}</dd>
              <dt className="text-text-muted">Contact</dt>
              <dd className="text-text font-medium">{investor.contact_person || "—"}</dd>
              <dt className="text-text-muted">Status</dt>
              <dd><StatusBadge status={investor.verification_status} /></dd>
              <dt className="text-text-muted">Member since</dt>
              <dd className="text-text font-medium">{formatDate(investor.user?.created_at) || "—"}</dd>
              <dt className="text-text-muted">Email</dt>
              <dd className="text-text font-medium break-all">{investor.user?.email || "—"}</dd>
              <dt className="text-text-muted">Phone</dt>
              <dd className="text-text font-medium">{investor.user?.phone || "—"}</dd>
              <dt className="text-text-muted">Sectors</dt>
              <dd className="text-text font-medium">{(investor.interested_sectors ?? []).join(", ") || "—"}</dd>
              <dt className="text-text-muted">Stages</dt>
              <dd className="text-text font-medium capitalize">{(investor.preferred_stages ?? []).join(", ") || "—"}</dd>
            </dl>

            {investor.proof_url && isProtectedFilePath(investor.proof_url) && (
              <ProofViewer path={investor.proof_url} />
            )}

            <div className="flex flex-wrap gap-3 pt-2">
              {investor.verification_status !== "approved" && (
                <Button
                  variant="primary"
                  onClick={() =>
                    setConfirmAction({
                      type: "approve",
                      id: investor.id,
                      name: investor.organisation_name,
                    })
                  }
                >
                  Approve
                </Button>
              )}
              {investor.verification_status !== "rejected" && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setRejectReason("");
                    setConfirmAction({
                      type: "reject",
                      id: investor.id,
                      name: investor.organisation_name,
                    });
                  }}
                >
                  Reject…
                </Button>
              )}
              <Button variant="ghost" onClick={() => setSelectedId(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Approve ConfirmModal */}
      <ConfirmModal
        open={confirmAction?.type === "approve"}
        onClose={() => setConfirmAction(null)}
        onConfirm={() => approveMutation.mutate(confirmAction.id)}
        loading={approveMutation.isPending}
        title="Approve investor?"
        description={`Grant ${confirmAction?.name || "this investor"} verified access to startup discovery.`}
        confirmLabel="Approve investor"
      />

      {/* Reject ConfirmModal with optional reason */}
      <ConfirmModal
        open={confirmAction?.type === "reject"}
        onClose={() => setConfirmAction(null)}
        onConfirm={() =>
          rejectMutation.mutate({
            id: confirmAction.id,
            reason: rejectReason.trim(),
          })
        }
        loading={rejectMutation.isPending}
        variant="secondary"
        title="Reject investor?"
        description="The optional reason below is sent to the investor as a notification."
        confirmLabel="Confirm rejection"
      >
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="reject-reason" className="text-xs font-medium text-text">
              Reason (optional)
            </label>
            <span className="text-xs text-text-muted tabular-nums">
              {rejectReason.length} / 500
            </span>
          </div>
          <textarea
            id="reject-reason"
            rows={3}
            maxLength={500}
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Explain why verification could not be approved..."
            className="w-full border border-border rounded px-3 py-2 text-sm text-text bg-surface resize-y focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
      </ConfirmModal>
    </main>
  );
}

function ProofViewer({ path }) {
  const [url, setUrl] = useState(null);
  const [err, setErr] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl = null;
    fetchProtectedFileBlobUrl(path)
      .then((u) => {
        if (!active) {
          URL.revokeObjectURL(u);
          return;
        }
        objectUrl = u;
        setUrl(u);
      })
      .catch(() => {
        if (active) setErr(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);

  if (err) return <p className="text-xs text-risk-text">Could not load proof document.</p>;
  if (!url) return <p className="text-xs text-text-muted">Loading proof document…</p>;
  return (
    <div className="rounded-md border border-border-soft bg-surface-muted p-3">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-sm font-medium text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
      >
        Open verification proof ↗
      </a>
    </div>
  );
}
