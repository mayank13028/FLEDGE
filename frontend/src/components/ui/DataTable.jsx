import { Button } from "./Button";
import { Card } from "./Card";
import { EmptyState } from "./EmptyState";
import { Skeleton } from "./Skeleton";

export function DataTable({
  columns,
  data = [],
  keyField = "id",
  loading = false,
  emptyTitle = "No records found",
  emptyMessage,
  meta,
  onPageChange,
  renderCard,
}) {
  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading table">
        <div className="hidden md:block rounded-lg border border-border-soft overflow-hidden">
          <div className="divide-y divide-border-soft">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="p-3.5 flex gap-4">
                <Skeleton className="h-4 flex-1" />
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-4 w-20" />
              </div>
            ))}
          </div>
        </div>
        <div className="md:hidden space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <Card key={i} className="p-4 space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-28" />
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (!data || data.length === 0) {
    return <EmptyState title={emptyTitle} message={emptyMessage} />;
  }

  return (
    <div className="space-y-4">
      {/* Desktop table */}
      <div className="hidden md:block rounded-lg border border-border-soft overflow-x-auto bg-surface">
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="border-b border-border-soft bg-surface-muted">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`py-2.5 px-3.5 text-xs font-semibold text-text-muted uppercase tracking-wide ${
                    col.align === "right" ? "text-right" : "text-left"
                  } ${col.className || ""}`}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-soft">
            {data.map((row, idx) => (
              <tr
                key={row[keyField] ?? idx}
                className="hover:bg-surface-muted/60 transition-colors"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={`py-3 px-3.5 text-text align-middle ${
                      col.align === "right" ? "text-right" : "text-left"
                    } ${col.className || ""}`}
                  >
                    {col.render ? col.render(row) : row[col.key] ?? "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card fallback */}
      <ul className="md:hidden space-y-3">
        {data.map((row, idx) => {
          const key = row[keyField] ?? idx;
          if (renderCard) {
            return <li key={key}>{renderCard(row)}</li>;
          }
          return (
            <li key={key}>
              <Card className="p-4 space-y-2">
                {columns.map((col) => {
                  const val = col.render ? col.render(row) : row[col.key] ?? "—";
                  if (!col.header) {
                    return (
                      <div key={col.key} className="pt-2 border-t border-border-soft flex justify-end">
                        {val}
                      </div>
                    );
                  }
                  return (
                    <div key={col.key} className="flex items-start justify-between gap-3 text-sm">
                      <span className="text-xs text-text-muted shrink-0">{col.header}</span>
                      <span className="text-text text-right break-words min-w-0">{val}</span>
                    </div>
                  );
                })}
              </Card>
            </li>
          );
        })}
      </ul>

      {/* Server pagination */}
      {meta && meta.totalPages > 1 && onPageChange && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onPageChange(Math.max(1, meta.page - 1))}
            disabled={meta.page <= 1}
          >
            Previous
          </Button>
          <span className="text-xs text-text-muted tabular-nums">
            Page {meta.page} of {meta.totalPages}
            {meta.total != null ? ` (${meta.total} total)` : ""}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => onPageChange(meta.page + 1)}
            disabled={meta.page >= meta.totalPages}
          >
            Next
          </Button>
        </div>
      )}
    </div>
  );
}
