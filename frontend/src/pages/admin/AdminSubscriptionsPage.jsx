import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { formatDate, formatInrPaise } from "../../lib/format";
import { Card, DataTable } from "../../components/ui";

const TABS = ["subscriptions", "payments"];

export default function AdminSubscriptionsPage() {
  const [tab, setTab] = useState("subscriptions");
  const [page, setPage] = useState(1);

  const ledgerQuery = useQuery({
    queryKey: ["admin", tab, page],
    queryFn: async () => {
      const path =
        tab === "subscriptions"
          ? `/admin/subscriptions?page=${page}&limit=20`
          : `/admin/payments?page=${page}&limit=20`;
      const res = await api.get(path);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta ?? null };
    },
  });

  const subColumns = [
    { key: "investor_id", header: "Investor ID" },
    {
      key: "plan",
      header: "Plan",
      render: (s) => <span className="capitalize font-medium">{s.plan}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (s) => <span className="capitalize">{s.status}</span>,
    },
    {
      key: "start_date",
      header: "Start",
      render: (s) => <span className="text-xs text-text-muted">{formatDate(s.start_date) || "—"}</span>,
    },
    {
      key: "end_date",
      header: "End",
      render: (s) => <span className="text-xs text-text-muted">{formatDate(s.end_date) || "—"}</span>,
    },
    {
      key: "renewal_cancelled",
      header: "Cancelled",
      render: (s) => <span className="text-xs text-text-muted">{s.renewal_cancelled ? "Yes" : "No"}</span>,
    },
  ];

  const payColumns = [
    {
      key: "created_at",
      header: "Date",
      render: (p) => <span className="text-xs text-text-muted">{formatDate(p.created_at) || "—"}</span>,
    },
    {
      key: "amount",
      header: "Amount",
      render: (p) => <span className="font-medium tabular-nums">{formatInrPaise(p.amount) || "—"}</span>,
    },
    {
      key: "status",
      header: "Status",
      render: (p) => <span className="capitalize">{p.status}</span>,
    },
    {
      key: "gateway_order_id",
      header: "Order ID",
      render: (p) => <span className="text-xs font-mono text-text-muted break-all">{p.gateway_order_id || "—"}</span>,
    },
    {
      key: "gateway_payment_id",
      header: "Payment ID",
      render: (p) => <span className="text-xs font-mono text-text-muted break-all">{p.gateway_payment_id || "—"}</span>,
    },
  ];

  return (
    <main className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold text-text mb-6">Subscriptions &amp; Payments</h1>

      <div className="flex gap-1 mb-5 border-b border-border-soft" role="tablist">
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
            {t}
          </button>
        ))}
      </div>

      {ledgerQuery.error && (
        <Card className="p-4 mb-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm text-risk-text">
            {ledgerQuery.error?.message || "Failed to load ledger."}
          </p>
        </Card>
      )}

      <DataTable
        columns={tab === "subscriptions" ? subColumns : payColumns}
        data={ledgerQuery.data?.items ?? []}
        loading={ledgerQuery.isLoading}
        emptyTitle={`No ${tab} found`}
        meta={ledgerQuery.data?.meta}
        onPageChange={setPage}
      />
    </main>
  );
}
