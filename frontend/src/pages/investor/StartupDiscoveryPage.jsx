import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { api } from "../../lib/api";
import {
  Button,
  Card,
  EmptyState,
  Input,
  Skeleton,
  useToast,
} from "../../components/ui";
import { StartupCard } from "../../components/domain/StartupCard";

const PAGE_LIMIT = 12;

const STAGE_OPTIONS = [
  { value: "idea", label: "Idea" },
  { value: "mvp", label: "MVP" },
  { value: "revenue", label: "Revenue" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest" },
  { value: "score_desc", label: "Highest AI Score" },
  { value: "ask_asc", label: "Ask: Low to High" },
  { value: "ask_desc", label: "Ask: High to Low" },
];

function buildApiQueryString(searchParams) {
  const qs = new URLSearchParams();
  const page = Number(searchParams.get("page")) || 1;
  qs.set("page", String(Math.max(1, page)));
  qs.set("limit", String(PAGE_LIMIT));

  const q = searchParams.get("q")?.trim();
  if (q) qs.set("q", q.slice(0, 160));

  for (const sec of searchParams.getAll("sector")) {
    if (sec.trim()) qs.append("sector", sec.trim().slice(0, 80));
  }
  for (const st of searchParams.getAll("stage")) {
    if (["idea", "mvp", "revenue"].includes(st)) qs.append("stage", st);
  }

  const loc = searchParams.get("location")?.trim();
  if (loc) qs.set("location", loc.slice(0, 120));

  const askMin = searchParams.get("ask_min")?.trim();
  if (askMin && /^\d+$/.test(askMin)) qs.set("ask_min", askMin);

  const askMax = searchParams.get("ask_max")?.trim();
  if (askMax && /^\d+$/.test(askMax)) qs.set("ask_max", askMax);

  const cat = searchParams.get("category");
  if (cat === "normal" || cat === "premium") qs.set("category", cat);

  const sort = searchParams.get("sort");
  if (sort && SORT_OPTIONS.some((o) => o.value === sort)) {
    qs.set("sort", sort);
  }

  return qs.toString();
}

export default function StartupDiscoveryPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlQ = searchParams.get("q") ?? "";
  const [searchInput, setSearchInput] = useState(urlQ);
  const [sectorInput, setSectorInput] = useState(
    searchParams.getAll("sector").join(", ")
  );
  const [locationInput, setLocationInput] = useState(
    searchParams.get("location") ?? ""
  );
  const [askMinInput, setAskMinInput] = useState(
    searchParams.get("ask_min") ?? ""
  );
  const [askMaxInput, setAskMaxInput] = useState(
    searchParams.get("ask_max") ?? ""
  );
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Keep searchInput synced if URL changes via browser back/forward
  useEffect(() => {
    setSearchInput(urlQ);
  }, [urlQ]);

  // 300ms debounced search -> URL
  useEffect(() => {
    const timer = setTimeout(() => {
      const trimmed = searchInput.trim();
      const current = searchParams.get("q") ?? "";
      if (trimmed === current) return;
      const next = new URLSearchParams(searchParams);
      if (trimmed) next.set("q", trimmed.slice(0, 160));
      else next.delete("q");
      next.set("page", "1");
      setSearchParams(next, { replace: true });
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput, searchParams, setSearchParams]);

  const queryString = useMemo(
    () => buildApiQueryString(searchParams),
    [searchParams]
  );

  const discoveryQuery = useQuery({
    queryKey: ["startups", "list", queryString],
    queryFn: async () => {
      const res = await api.get(`/startups?${queryString}`);
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta };
    },
  });

  // Fetch saved IDs so discovery cards reflect saved state
  const savedIdsQuery = useQuery({
    queryKey: ["investor", "saved-ids"],
    queryFn: async () => {
      const res = await api.get("/investor/saved?page=1&limit=100");
      if (res.error) return new Set();
      return new Set((res.data ?? []).map((item) => item.id));
    },
  });

  const saveMutation = useMutation({
    mutationFn: async ({ id, currentlySaved }) => {
      const res = currentlySaved
        ? await api.delete(`/startups/${id}/save`)
        : await api.post(`/startups/${id}/save`, {});
      if (res.error) throw res.error;
      return res.data;
    },
    onMutate: async ({ id, currentlySaved }) => {
      await queryClient.cancelQueries({ queryKey: ["investor", "saved-ids"] });
      const previous = queryClient.getQueryData(["investor", "saved-ids"]);
      queryClient.setQueryData(["investor", "saved-ids"], (old) => {
        const next = new Set(old ?? []);
        if (currentlySaved) next.delete(id);
        else next.add(id);
        return next;
      });
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(["investor", "saved-ids"], ctx.previous);
      }
      toast(err?.message || "Could not update saved status.", "error");
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["investor", "saved"] });
      queryClient.invalidateQueries({ queryKey: ["investor", "dashboard"] });
      toast(data?.saved ? "Startup saved." : "Removed from saved.", "success");
    },
  });

  const handleToggleSave = useCallback(
    (id, currentlySaved) => {
      saveMutation.mutate({ id, currentlySaved });
    },
    [saveMutation]
  );

  const selectedStages = searchParams.getAll("stage");
  const selectedCategory = searchParams.get("category") ?? "";
  const selectedSort = searchParams.get("sort") ?? "newest";
  const currentPage = Number(searchParams.get("page")) || 1;

  function updateParam(key, value) {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set("page", "1");
    setSearchParams(next);
  }

  function toggleStage(stage) {
    const next = new URLSearchParams(searchParams);
    const current = next.getAll("stage");
    next.delete("stage");
    const updated = current.includes(stage)
      ? current.filter((s) => s !== stage)
      : [...current, stage];
    for (const s of updated) next.append("stage", s);
    next.set("page", "1");
    setSearchParams(next);
  }

  function applyTextFilters(e) {
    e.preventDefault();
    const next = new URLSearchParams(searchParams);

    next.delete("sector");
    for (const raw of sectorInput.split(",")) {
      const s = raw.trim();
      if (s) next.append("sector", s.slice(0, 80));
    }

    const loc = locationInput.trim();
    if (loc) next.set("location", loc.slice(0, 120));
    else next.delete("location");

    const minClean = askMinInput.trim();
    if (minClean && /^\d+$/.test(minClean)) next.set("ask_min", minClean);
    else next.delete("ask_min");

    const maxClean = askMaxInput.trim();
    if (maxClean && /^\d+$/.test(maxClean)) next.set("ask_max", maxClean);
    else next.delete("ask_max");

    next.set("page", "1");
    setSearchParams(next);
  }

  function resetAllFilters() {
    setSearchInput("");
    setSectorInput("");
    setLocationInput("");
    setAskMinInput("");
    setAskMaxInput("");
    setSearchParams({});
  }

  const items = discoveryQuery.data?.items ?? [];
  const meta = discoveryQuery.data?.meta;
  const savedSet = savedIdsQuery.data ?? new Set();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6 text-ink">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border-soft pb-5">
        <div>
          <h1 className="text-2xl font-semibold text-ink">
            Startup Discovery
          </h1>
          <p className="text-sm text-text-muted mt-1">
            Browse live, AI-evaluated startups across India
          </p>
        </div>
        {meta && (
          <span className="text-xs text-text-muted tabular-nums">
            {meta.total} startup{meta.total === 1 ? "" : "s"} found
          </span>
        )}
      </div>

      {/* Search + Sort + Filter toggle */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search startups by name or sector"
            aria-label="Search startups"
            className="pl-9"
          />
        </div>

        <select
          aria-label="Sort startups"
          value={selectedSort}
          onChange={(e) => updateParam("sort", e.target.value)}
          className="rounded-md border border-border bg-surface px-3 py-2 text-sm text-ink min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <Button
          type="button"
          variant="secondary"
          aria-expanded={filtersOpen}
          onClick={() => setFiltersOpen((v) => !v)}
        >
          <SlidersHorizontal size={16} aria-hidden="true" />
          Filters
        </Button>
      </div>

      {/* Expandable Filter Panel */}
      {filtersOpen && (
        <Card className="p-5">
          <form
            onSubmit={applyTextFilters}
            className="flex flex-col gap-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="filter-sector"
                  className="text-xs font-medium text-ink"
                >
                  Sectors (comma-separated)
                </label>
                <Input
                  id="filter-sector"
                  value={sectorInput}
                  onChange={(e) => setSectorInput(e.target.value)}
                  placeholder="e.g. agritech, fintech"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="filter-location"
                  className="text-xs font-medium text-ink"
                >
                  Location
                </label>
                <Input
                  id="filter-location"
                  maxLength={120}
                  value={locationInput}
                  onChange={(e) => setLocationInput(e.target.value)}
                  placeholder="e.g. Bengaluru"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="filter-ask-min"
                  className="text-xs font-medium text-ink"
                >
                  Min Ask (INR paise)
                </label>
                <Input
                  id="filter-ask-min"
                  type="number"
                  min={0}
                  step={1}
                  value={askMinInput}
                  onChange={(e) => setAskMinInput(e.target.value)}
                  placeholder="e.g. 1000000"
                />
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="filter-ask-max"
                  className="text-xs font-medium text-ink"
                >
                  Max Ask (INR paise)
                </label>
                <Input
                  id="filter-ask-max"
                  type="number"
                  min={0}
                  step={1}
                  value={askMaxInput}
                  onChange={(e) => setAskMaxInput(e.target.value)}
                  placeholder="e.g. 50000000"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-border-soft">
              <div className="flex flex-wrap items-center gap-4">
                <fieldset className="flex flex-wrap items-center gap-3">
                  <legend className="sr-only">Stage</legend>
                  <span className="text-xs font-medium text-ink" aria-hidden="true">Stage:</span>
                  {STAGE_OPTIONS.map((st) => (
                    <label
                      key={st.value}
                      className="inline-flex items-center gap-1.5 text-xs text-ink cursor-pointer min-h-[36px]"
                    >
                      <input
                        type="checkbox"
                        checked={selectedStages.includes(st.value)}
                        onChange={() => toggleStage(st.value)}
                        className="h-4 w-4 accent-primary"
                      />
                      {st.label}
                    </label>
                  ))}
                </fieldset>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="filter-category"
                    className="text-xs font-medium text-ink"
                  >
                    Category:
                  </label>
                  <select
                    id="filter-category"
                    value={selectedCategory}
                    onChange={(e) => updateParam("category", e.target.value)}
                    className="rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs text-ink min-h-[36px]"
                  >
                    <option value="">All</option>
                    <option value="normal">Normal</option>
                    <option value="premium">Premium</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={resetAllFilters}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Reset
                </Button>
                <Button type="submit" size="sm">
                  Apply Filters
                </Button>
              </div>
            </div>
          </form>
        </Card>
      )}

      {/* Results grid */}
      {discoveryQuery.isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-56 w-full rounded-xl" />
          ))}
        </div>
      ) : discoveryQuery.error ? (
        <Card className="p-6 flex flex-col items-start gap-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm font-medium text-risk-text">
            {discoveryQuery.error.message || "Unable to load startups."}
          </p>
          <Button variant="secondary" onClick={() => discoveryQuery.refetch()}>
            Try again
          </Button>
        </Card>
      ) : items.length === 0 ? (
        <Card className="p-8">
          <EmptyState
            title="No startups match your filters"
            description="Try broadening your search query, sector, or ask range."
            action={
              <Button variant="secondary" onClick={resetAllFilters}>
                Clear Filters
              </Button>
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
                isSaved={savedSet.has(startup.id)}
                saving={saveMutation.isPending}
                onToggleSave={handleToggleSave}
              />
            ))}
          </div>

          {meta && meta.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.set("page", String(Math.max(1, currentPage - 1)));
                  setSearchParams(next);
                }}
              >
                Previous
              </Button>
              <span className="text-xs text-text-muted tabular-nums">
                Page {meta.page} of {meta.totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={currentPage >= meta.totalPages}
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.set("page", String(currentPage + 1));
                  setSearchParams(next);
                }}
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
