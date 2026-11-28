import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Check, Copy, Mail, Phone, User } from "lucide-react";
import { api } from "../../lib/api";
import { formatDate } from "../../lib/format";
import {
  Button,
  Card,
  EmptyState,
  Skeleton,
  useToast,
} from "../../components/ui";

const PAGE_LIMIT = 10;

function CopyButton({ value, label, onCopied }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      onCopied?.(`${label} copied`);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      onCopied?.("Could not copy to clipboard", "error");
    }
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleCopy}
      aria-label={`Copy ${label}`}
      className="min-h-[36px] px-2.5 text-xs"
    >
      {copied ? (
        <>
          <Check size={14} className="text-success-text" aria-hidden="true" />
          <span className="text-success-text">Copied</span>
        </>
      ) : (
        <>
          <Copy size={14} aria-hidden="true" />
          <span>Copy</span>
        </>
      )}
    </Button>
  );
}

export default function FounderConnectionsPage() {
  const toast = useToast();
  const [page, setPage] = useState(1);

  const connectionsQuery = useQuery({
    queryKey: ["founder", "connections", page],
    queryFn: async () => {
      const res = await api.get(
        `/founder/connections?page=${page}&limit=${PAGE_LIMIT}`
      );
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta };
    },
  });

  if (connectionsQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-5">
        <Skeleton className="h-8 w-52" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
    );
  }

  if (connectionsQuery.error) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <Card className="p-6 flex flex-col items-start gap-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm font-medium text-risk-text">
            {connectionsQuery.error.message || "Unable to load connections."}
          </p>
          <Button variant="secondary" onClick={() => connectionsQuery.refetch()}>
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const items = connectionsQuery.data?.items ?? [];
  const meta = connectionsQuery.data?.meta;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border-soft pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-text">Connections</h1>
          <p className="text-sm text-text-muted mt-1">
            Contact details for investors whose interest you accepted.
          </p>
        </div>
        {meta && meta.total > 0 && (
          <span className="text-xs text-text-muted tabular-nums">
            {meta.total} connection{meta.total === 1 ? "" : "s"}
          </span>
        )}
      </div>

      {items.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            title="No connections yet"
            description="When you accept an investor's interest request, their contact details appear here."
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((conn) => {
            const c = conn.contact ?? {};
            return (
              <Card key={conn.id} className="p-5 flex flex-col gap-4">
                <div className="flex items-start justify-between gap-3 border-b border-border-soft pb-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <User
                      size={18}
                      className="text-primary shrink-0"
                      aria-hidden="true"
                    />
                    <h2 className="text-base font-semibold text-text truncate">
                      {c.name || "Connected Investor"}
                    </h2>
                  </div>
                  <span className="text-xs text-text-muted shrink-0">
                    {formatDate(conn.created_at) ?? ""}
                  </span>
                </div>

                <div className="flex flex-col gap-2.5 text-sm">
                  {c.email && (
                    <div className="flex items-center justify-between gap-2 rounded-md bg-surface-muted px-3 py-2 border border-border-soft">
                      <div className="flex items-center gap-2 min-w-0">
                        <Mail
                          size={15}
                          className="text-text-muted shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate text-text">{c.email}</span>
                      </div>
                      <CopyButton
                        value={c.email}
                        label="Email"
                        onCopied={(msg, v) => toast(msg, v || "success")}
                      />
                    </div>
                  )}

                  {c.phone && (
                    <div className="flex items-center justify-between gap-2 rounded-md bg-surface-muted px-3 py-2 border border-border-soft">
                      <div className="flex items-center gap-2 min-w-0">
                        <Phone
                          size={15}
                          className="text-text-muted shrink-0"
                          aria-hidden="true"
                        />
                        <span className="truncate text-text tabular-nums">
                          {c.phone}
                        </span>
                      </div>
                      <CopyButton
                        value={c.phone}
                        label="Phone"
                        onCopied={(msg, v) => toast(msg, v || "success")}
                      />
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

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
    </div>
  );
}
