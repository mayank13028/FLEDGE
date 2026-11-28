import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "../../lib/api";
import { Button, Card, EmptyState, Skeleton, useToast } from "../../components/ui";
import { StartupCard } from "../../components/domain/StartupCard";

const PAGE_LIMIT = 12;

export default function SavedStartupsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);

  const savedQuery = useQuery({
    queryKey: ["investor", "saved", page],
    queryFn: async () => {
      const res = await api.get(
        `/investor/saved?page=${page}&limit=${PAGE_LIMIT}`
      );
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta };
    },
  });

  const unsaveMutation = useMutation({
    mutationFn: async (startupId) => {
      const res = await api.delete(`/startups/${startupId}/save`);
      if (res.error) throw res.error;
      return res.data;
    },
    onMutate: async (startupId) => {
      await queryClient.cancelQueries({ queryKey: ["investor", "saved", page] });
      const previous = queryClient.getQueryData(["investor", "saved", page]);
      queryClient.setQueryData(["investor", "saved", page], (old) =>
        old
          ? { ...old, items: old.items.filter((item) => item.id !== startupId) }
          : old
      );
      return { previous };
    },
    onError: (err, _id, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(["investor", "saved", page], ctx.previous);
      }
      toast(err?.message || "Could not remove saved startup.", "error");
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["investor", "dashboard"] });
      toast("Removed from saved startups.", "success");
    },
  });

  const items = savedQuery.data?.items ?? [];
  const meta = savedQuery.data?.meta;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6 text-ink">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border-soft pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Saved Startups</h1>
          <p className="text-sm text-text-muted mt-1">
            Startups you bookmarked for follow-up.
          </p>
        </div>
        {meta && meta.total > 0 && (
          <span className="text-xs text-text-muted tabular-nums">
            {meta.total} saved
          </span>
        )}
      </div>

      {savedQuery.isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56 rounded-xl" />
          ))}
        </div>
      ) : savedQuery.error ? (
        <Card className="p-6 flex flex-col items-start gap-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm font-medium text-risk-text">
            {savedQuery.error.message || "Unable to load saved startups."}
          </p>
          <Button variant="secondary" onClick={() => savedQuery.refetch()}>
            Try again
          </Button>
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            title="No saved startups"
            description="Bookmark startups in discovery to review them here."
            action={
              <Link
                to="/startups"
                className="inline-flex items-center justify-center min-h-[44px] rounded-md bg-primary px-5 py-2 text-sm font-medium text-white hover:bg-primary-dark"
              >
                Discover Startups
              </Link>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {items.map((startup) => (
              <StartupCard
                key={startup.id}
                startup={startup}
                isSaved
                saving={unsaveMutation.isPending}
                onToggleSave={(id) => unsaveMutation.mutate(id)}
              />
            ))}
          </div>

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
        </>
      )}
    </div>
  );
}
