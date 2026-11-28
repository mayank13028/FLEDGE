export function PageSkeleton() {
  return (
    <div className="p-6 space-y-4 animate-pulse" aria-busy="true" aria-label="Loading page">
      <div className="h-6 w-48 rounded bg-border/30" />
      <div className="h-32 w-full rounded border border-border/40 bg-border/15" />
    </div>
  );
}
