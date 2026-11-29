import { CompanyLogo } from "../../components/domain/CompanyLogo";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import { Button, Card, EmptyState, Skeleton, useToast } from "../../components/ui";
import { ReportModal } from "../../components/domain";

export default function InvestorConnectionsPage() {
  const [page, setPage] = useState(1);
  const [reportTarget, setReportTarget] = useState(null);
  const { toast } = useToast();

  const connectionsQuery = useQuery({
    queryKey: ["investor", "connections", page],
    queryFn: async () => {
      const res = await api.get(`/investor/connections?page=${page}&limit=20`);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta ?? null };
    },
  });

  async function copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      toast({ message: `${label} copied.`, variant: "success" });
    } catch {
      toast({ message: "Could not copy to clipboard.", variant: "error" });
    }
  }

  const items = connectionsQuery.data?.items ?? [];
  const meta = connectionsQuery.data?.meta ?? null;

  return (
    <main className="max-w-3xl mx-auto px-4 py-8 text-ink">
      <h1 className="text-2xl font-semibold text-ink mb-6">Connections</h1>

      {connectionsQuery.error && (
        <Card className="p-4 mb-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm text-risk-text">
            {connectionsQuery.error?.message || "Failed to load connections."}
          </p>
        </Card>
      )}

      {connectionsQuery.isLoading ? (
        <ul className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <li key={i} className="rounded-lg border border-border-soft p-4">
              <Skeleton className="h-5 w-40 mb-2" />
              <Skeleton className="h-4 w-56 mb-1" />
              <Skeleton className="h-4 w-32" />
            </li>
          ))}
        </ul>
      ) : items.length === 0 ? (
        <EmptyState
          title="No connections yet"
          message="When a founder accepts your interest, their contact details will appear here."
          action={
            <Link to="/startups">
              <Button variant="primary" size="sm">Browse startups</Button>
            </Link>
          }
        />
      ) : (
        <>
          <ul className="space-y-3">
            {items.map((conn) => {
              const { contact, startup_id, created_at } = conn;
              return (
                <li
                  key={conn.id}
                  className="rounded-lg border border-border-soft bg-surface p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <Link
                      to={`/startups/${startup_id}`}
                      className="inline-flex items-center gap-2 text-sm font-semibold text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                    >
                      <CompanyLogo size="sm" name={conn.company_name} logoUrl={conn.logo_url} />
                      {conn.company_name || `Startup #${startup_id}`}
                    </Link>
                    <div className="flex items-center gap-3">
                      <span className="text-xs text-text-muted">
                        Connected {formatDate(created_at)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setReportTarget(startup_id)}
                        className="text-xs text-text-muted hover:text-risk-text underline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
                      >
                        Report
                      </button>
                    </div>
                  </div>

                  {contact ? (
                    <dl className="space-y-2">
                      {contact.name && (
                        <ContactRow
                          label="Name"
                          value={contact.name}
                          onCopy={() => copyText(contact.name, "Name")}
                        />
                      )}
                      {contact.email && (
                        <ContactRow
                          label="Email"
                          value={contact.email}
                          onCopy={() => copyText(contact.email, "Email")}
                        />
                      )}
                      {contact.phone && (
                        <ContactRow
                          label="Phone"
                          value={contact.phone}
                          onCopy={() => copyText(contact.phone, "Phone")}
                        />
                      )}
                    </dl>
                  ) : (
                    <p className="text-sm text-text-muted">Contact details not available.</p>
                  )}
                </li>
              );
            })}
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

      <ReportModal
        open={reportTarget != null}
        onClose={() => setReportTarget(null)}
        targetStartupId={reportTarget}
        targetLabel={reportTarget ? `Startup #${reportTarget}` : undefined}
      />
    </main>
  );
}

function ContactRow({ label, value, onCopy }) {
  return (
    <div className="flex items-center gap-2">
      <dt className="text-xs font-medium text-text-muted w-12 shrink-0">{label}</dt>
      <dd className="text-sm text-ink flex-1 break-all">{value}</dd>
      <button
        type="button"
        onClick={onCopy}
        aria-label={`Copy ${label}`}
        className="shrink-0 text-xs font-medium text-primary border border-primary rounded px-2.5 py-1 hover:bg-primary-tint focus:outline-none focus-visible:ring-2 focus-visible:ring-primary min-h-[44px] sm:min-h-[36px]"
      >
        Copy
      </button>
    </div>
  );
}
