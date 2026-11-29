import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  ExternalLink,
  FileText,
  Mail,
  MapPin,
  Phone,
  Play,
  ShieldAlert,
  User,
} from "lucide-react";
import { clsx } from "clsx";
import { api } from "../../lib/api";
import {
  fetchProtectedFileBlobUrl,
  formatDate,
  formatInrPaise,
  formatNumber,
  isProtectedFilePath,
  safeHttpUrl,
} from "../../lib/format";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Modal,
  Skeleton,
  SkeletonText,
  useToast,
} from "../../components/ui";
import {
  CategoryBadge,
  LockedOverlay,
  ReportModal,
  StatusBadge,
} from "../../components/domain";

const SHARE_SEGMENTS = [
  "bg-primary text-white",
  "bg-ai-bg text-ink",
  "bg-accent text-ink",
  "bg-premium text-ink",
  "bg-ink text-white",
  "bg-success-text text-white",
  "bg-text-muted text-white",
];

const SHARE_SWATCHES = [
  "bg-primary",
  "bg-ai-bg border border-ink/40",
  "bg-accent border border-ink/40",
  "bg-premium border border-ink/40",
  "bg-ink",
  "bg-success-text",
  "bg-text-muted",
];

function StartupLogo({ logoUrl, companyName }) {
  const [resolvedSrc, setResolvedSrc] = useState(null);
  const [failed, setFailed] = useState(false);

  const isFile = isProtectedFilePath(logoUrl);
  const extUrl = safeHttpUrl(logoUrl);

  useEffect(() => {
    setFailed(false);
    if (!isFile) {
      setResolvedSrc(extUrl);
      return;
    }
    let active = true;
    let objectUrl = null;
    fetchProtectedFileBlobUrl(logoUrl)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setResolvedSrc(url);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [logoUrl, isFile, extUrl]);

  const initials = (companyName || "S")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  if (!resolvedSrc || failed) {
    return (
      <div
        className="h-16 w-16 shrink-0 rounded-xl border border-border bg-surface-muted flex items-center justify-center text-base font-semibold text-text-muted select-none"
        aria-hidden="true"
      >
        {initials || "S"}
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={`${companyName || "Startup"} logo`}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-16 w-16 shrink-0 rounded-xl border border-border object-cover bg-surface"
    />
  );
}

function ShareholdingBar({ shareholding }) {
  if (!Array.isArray(shareholding) || shareholding.length === 0) return null;
  const total = shareholding.reduce(
    (sum, row) => sum + Number(row.percentage ?? 0),
    0
  );
  if (total <= 0) return null;

  return (
    <div className="flex flex-col gap-3">
      <div
        className="flex h-7 w-full overflow-hidden rounded-lg border border-border bg-surface-muted"
        role="img"
        aria-label={`Shareholding breakdown across ${shareholding.length} holders`}
      >
        {shareholding.map((row, idx) => {
          const pct = Number(row.percentage ?? 0);
          const widthPct = (pct / total) * 100;
          const colorCls = SHARE_SEGMENTS[idx % SHARE_SEGMENTS.length];
          return (
            <div
              key={`${row.holder_name}-${idx}`}
              style={{ width: `${widthPct}%` }}
              className={clsx(
                "h-full flex items-center justify-center text-[11px] font-medium px-1 truncate border-r border-surface last:border-r-0",
                colorCls
              )}
              title={`${row.holder_name}: ${pct}%`}
            >
              {widthPct >= 14 ? `${pct}%` : null}
            </div>
          );
        })}
      </div>

      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-text">
        {shareholding.map((row, idx) => (
          <li
            key={`${row.holder_name}-legend-${idx}`}
            className="flex items-center gap-2"
          >
            <span
              className={clsx(
                "h-2.5 w-2.5 rounded-sm shrink-0",
                SHARE_SWATCHES[idx % SHARE_SWATCHES.length]
              )}
              aria-hidden="true"
            />
            <span className="font-medium">{row.holder_name}</span>
            <span className="text-text-muted tabular-nums">
              {Number(row.percentage ?? 0)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function DetailSection({ title, body, isPremium }) {
  if (!body) return null;
  return (
    <Card
      variant={isPremium ? "premium" : "default"}
      className="p-5 flex flex-col gap-2"
    >
      <h2
        className={clsx(
          "text-sm font-semibold",
          isPremium ? "text-ink" : "text-text"
        )}
      >
        {title}
      </h2>
      <p
        className={clsx(
          "text-sm leading-relaxed whitespace-pre-line",
          isPremium ? "text-ink" : "text-text"
        )}
      >
        {body}
      </p>
    </Card>
  );
}

export default function StartupDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();

  const [interestModalOpen, setInterestModalOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const interestInput = useRef(null);
  const [interestMessage, setInterestMessage] = useState("");
  const [interestFormError, setInterestFormError] = useState("");
  const [loadingFileKey, setLoadingFileKey] = useState(null);
  const [videoState, setVideoState] = useState({ loaded: false, blobUrl: null });

  useEffect(() => {
    return () => {
      if (videoState.blobUrl) URL.revokeObjectURL(videoState.blobUrl);
    };
  }, [videoState.blobUrl]);

  const startupQuery = useQuery({
    queryKey: ["startup", id],
    enabled: Boolean(id),
    retry: (count, err) => {
      if (
        err?.code === "PREMIUM_LOCKED" ||
        err?.code === "INVESTOR_NOT_VERIFIED" ||
        err?.code === "NOT_FOUND" ||
        err?.code === "VALIDATION_ERROR"
      ) {
        return false;
      }
      return count < 1;
    },
    queryFn: async () => {
      const res = await api.get(`/startups/${id}`);
      if (res.error) throw res.error;
      return res.data;
    },
  });

  const saveMutation = useMutation({
    mutationFn: async (currentlySaved) => {
      const res = currentlySaved
        ? await api.delete(`/startups/${id}/save`)
        : await api.post(`/startups/${id}/save`, {});
      if (res.error) throw res.error;
      return res.data;
    },
    onMutate: async (currentlySaved) => {
      await queryClient.cancelQueries({ queryKey: ["startup", id] });
      const previous = queryClient.getQueryData(["startup", id]);
      queryClient.setQueryData(["startup", id], (old) =>
        old ? { ...old, is_saved: !currentlySaved } : old
      );
      return { previous };
    },
    onError: (err, _vars, ctx) => {
      if (ctx?.previous) {
        queryClient.setQueryData(["startup", id], ctx.previous);
      }
      toast(err?.message || "Could not update saved status.", "error");
    },
    onSuccess: (data) => {
      toast(data?.saved ? "Startup saved." : "Removed from saved.", "success");
    },
  });

  function closeInterest() {
    setInterestModalOpen(false);
    setInterestMessage("");
    setInterestFormError("");
  }

  const expressInterestMutation = useMutation({
    mutationFn: async (msg) => {
      const body = msg ? { message: msg } : {};
      const res = await api.post(`/startups/${id}/interest`, body);
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(["startup", id], (old) =>
        old ? { ...old, interest_status: data?.status ?? "pending" } : old
      );
      closeInterest();
      toast("Interest sent to the founder.", "success");
    },
    onError: (err) => {
      setInterestFormError(err?.message || "Could not send interest.");
      toast(err?.message || "Failed to send interest.", "error");
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: async () => {
      const res = await api.delete(`/startups/${id}/interest`);
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => {
      queryClient.setQueryData(["startup", id], (old) =>
        old ? { ...old, interest_status: null } : old
      );
      toast("Interest withdrawn.", "success");
    },
    onError: (err) => {
      toast(err?.message || "Could not withdraw interest.", "error");
    },
  });

  async function handleOpenProtectedFile(key, path) {
    setLoadingFileKey(key);
    try {
      const blobUrl = await fetchProtectedFileBlobUrl(path);
      window.open(blobUrl, "_blank", "noopener,noreferrer");
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
    } catch {
      toast("Could not open attachment.", "error");
    } finally {
      setLoadingFileKey(null);
    }
  }

  async function handleLoadVideo(videoUrl) {
    const ext = safeHttpUrl(videoUrl);
    if (ext) {
      window.open(ext, "_blank", "noopener,noreferrer");
      return;
    }
    if (!isProtectedFilePath(videoUrl)) return;
    setLoadingFileKey("video");
    try {
      const blobUrl = await fetchProtectedFileBlobUrl(videoUrl);
      setVideoState({ loaded: true, blobUrl });
    } catch {
      toast("Could not load pitch video.", "error");
    } finally {
      setLoadingFileKey(null);
    }
  }

  if (startupQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-36 w-full rounded-xl" />
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-20 rounded-xl" />
          ))}
        </div>
        <SkeletonText lines={5} />
      </div>
    );
  }

  const errCode = startupQuery.error?.code;

  if (errCode === "PREMIUM_LOCKED") {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 flex flex-col gap-6">
        <Link
          to="/startups"
          className="inline-flex items-center gap-1.5 text-sm text-primary hover:underline w-fit"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to discovery
        </Link>
        <LockedOverlay
          locked
          tagline="Premium startup profile"
          onUpgrade={() => navigate("/investor/subscription")}
        >
          <Card variant="premium" className="p-8 flex flex-col gap-4">
            <div className="h-6 w-48 rounded bg-border-soft" />
            <div className="h-4 w-72 rounded bg-border-soft" />
            <div className="h-32 w-full rounded bg-border-soft" />
          </Card>
        </LockedOverlay>
      </div>
    );
  }

  if (errCode === "INVESTOR_NOT_VERIFIED") {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 flex flex-col gap-4">
        <Card className="p-6 flex flex-col gap-4 border-border bg-surface-muted">
          <div className="flex items-start gap-3">
            <ShieldAlert
              size={20}
              className="mt-0.5 shrink-0 text-primary"
              aria-hidden="true"
            />
            <div className="flex flex-col gap-1">
              <h1 className="text-lg font-semibold text-text">
                Organisation verification required
              </h1>
              <p className="text-sm text-text-muted">
                {startupQuery.error.message ||
                  "Your investor profile must be approved by an administrator before viewing startup details."}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              to="/investor/onboarding"
              className="inline-flex items-center justify-center min-h-[44px] rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
            >
              Check Verification Status
            </Link>
            <Link
              to="/investor/dashboard"
              className="inline-flex items-center justify-center min-h-[44px] rounded-md border border-border bg-surface px-4 py-2 text-sm font-medium text-text hover:bg-surface-muted"
            >
              Back to Dashboard
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (errCode === "NOT_FOUND" || errCode === "VALIDATION_ERROR") {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <EmptyState
          title="Startup not found"
          description="This startup profile may have been removed or is not currently live."
          action={
            <Link
              to="/startups"
              className="inline-flex items-center justify-center min-h-[44px] rounded-md bg-primary px-5 py-2 text-sm font-medium text-white hover:bg-primary-dark"
            >
              Browse Startups
            </Link>
          }
        />
      </div>
    );
  }

  if (startupQuery.error || !startupQuery.data) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <Card className="p-6 flex flex-col items-start gap-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm font-medium text-risk-text">
            {startupQuery.error?.message || "Unable to load startup details."}
          </p>
          <Button variant="secondary" onClick={() => startupQuery.refetch()}>
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const s = startupQuery.data;
  const isPremium = s.category === "premium";
  const websiteHref = safeHttpUrl(s.website);
  const deckExternal = safeHttpUrl(s.deck_url);
  const deckProtected = isProtectedFilePath(s.deck_url);
  const finExternal = safeHttpUrl(s.financials_url);
  const finProtected = isProtectedFilePath(s.financials_url);
  const videoExternal = safeHttpUrl(s.video_url);
  const videoProtected = isProtectedFilePath(s.video_url);

  const keyFacts = [
    s.ask_amount != null
      ? { label: "Ask Amount", value: formatInrPaise(s.ask_amount) }
      : null,
    s.equity_offered != null
      ? { label: "Equity Offered", value: `${s.equity_offered}%` }
      : null,
    s.revenue != null
      ? { label: "Revenue", value: formatInrPaise(s.revenue) }
      : null,
    s.users_count != null
      ? { label: "Users", value: formatNumber(s.users_count) }
      : null,
    s.team_size != null
      ? { label: "Team Size", value: formatNumber(s.team_size) }
      : null,
  ].filter(Boolean);

  const narrativeSections = [
    { title: "Problem", body: s.problem },
    { title: "Solution", body: s.solution },
    { title: "Target Market", body: s.target_market },
    { title: "Business Model", body: s.business_model },
    { title: "Use of Funds", body: s.use_of_funds },
    { title: "1-Year Roadmap", body: s.roadmap_1y },
    { title: "3-Year Roadmap", body: s.roadmap_3y },
    { title: "Growth Plan", body: s.growth_plan },
    { title: "Competitors", body: s.competitors },
  ].filter((sec) => Boolean(sec.body));

  const hasAttachments =
    deckExternal ||
    deckProtected ||
    finExternal ||
    finProtected ||
    videoExternal ||
    videoProtected;

  const actionControls = (
    <div className="flex items-center gap-3 w-full sm:w-auto">
      <Button
        variant="secondary"
        loading={saveMutation.isPending}
        onClick={() => saveMutation.mutate(Boolean(s.is_saved))}
        aria-pressed={Boolean(s.is_saved)}
        className="flex-1 sm:flex-initial"
      >
        {s.is_saved ? (
          <BookmarkCheck size={16} aria-hidden="true" />
        ) : (
          <Bookmark size={16} aria-hidden="true" />
        )}
        {s.is_saved ? "Saved" : "Save"}
      </Button>

      {s.interest_status == null && (
        <Button
          variant="cta"
          onClick={() => {
            setInterestFormError("");
            setInterestModalOpen(true);
          }}
          className="flex-1 sm:flex-initial"
        >
          Express Interest
        </Button>
      )}

      {s.interest_status === "pending" && (
        <div className="flex items-center gap-2 flex-1 sm:flex-initial justify-end">
          <StatusBadge status="pending" />
          <Button
            variant="secondary"
            loading={withdrawMutation.isPending}
            onClick={() => withdrawMutation.mutate()}
          >
            Withdraw
          </Button>
        </div>
      )}

      {s.interest_status === "accepted" && <StatusBadge status="accepted" />}
      {s.interest_status === "declined" && <StatusBadge status="declined" />}
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-24 sm:pb-10 flex flex-col gap-6">
      {/* Back link + Report */}
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/startups"
          className="inline-flex items-center gap-1.5 min-h-[44px] text-sm text-primary hover:underline w-fit"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to discovery
        </Link>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setReportModalOpen(true)}
        >
          Report startup
        </Button>
      </div>

      {/* Header card */}
      <Card
        variant={isPremium ? "premium" : "default"}
        className={clsx("p-6 flex flex-col gap-5", isPremium && "bg-premium-tint/30")}
      >
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <StartupLogo logoUrl={s.logo_url} companyName={s.company_name} />
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1
                  className={clsx(
                    "text-2xl font-semibold break-words",
                    isPremium ? "text-ink" : "text-text"
                  )}
                >
                  {s.company_name || "Untitled Startup"}
                </h1>
                {s.category && <CategoryBadge category={s.category} />}
              </div>
              {s.tagline && (
                <p
                  className={clsx(
                    "text-sm leading-snug",
                    isPremium ? "text-ink" : "text-text-muted"
                  )}
                >
                  {s.tagline}
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {s.sector && <Badge>{s.sector}</Badge>}
                {s.stage && <Badge variant="primary">{s.stage}</Badge>}
                {s.location && (
                  <Badge>
                    <MapPin size={12} aria-hidden="true" />
                    {s.location}
                  </Badge>
                )}
                {s.founded_on && (
                  <span className="text-xs text-text-muted">
                    Founded {formatDate(s.founded_on)}
                  </span>
                )}
                {websiteHref && (
                  <a
                    href={websiteHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    Website
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {/* Desktop actions */}
          <div className="hidden sm:flex shrink-0">{actionControls}</div>
        </div>
      </Card>

      {/* Accepted contact card */}
      {s.interest_status === "accepted" && s.contact && (
        <Card className="p-5 border-success-text/40 bg-success-tint/40 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-success-text">
              Founder Contact Details
            </h2>
            <StatusBadge status="accepted" />
          </div>
          <div className="flex flex-wrap gap-6 text-sm text-text">
            {s.contact.name && (
              <div className="flex items-center gap-2">
                <User size={16} className="text-success-text shrink-0" aria-hidden="true" />
                <span>{s.contact.name}</span>
              </div>
            )}
            {s.contact.email && (
              <div className="flex items-center gap-2">
                <Mail size={16} className="text-success-text shrink-0" aria-hidden="true" />
                <span>{s.contact.email}</span>
              </div>
            )}
            {s.contact.phone && (
              <div className="flex items-center gap-2">
                <Phone size={16} className="text-success-text shrink-0" aria-hidden="true" />
                <span>{s.contact.phone}</span>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Key facts */}
      {keyFacts.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {keyFacts.map((fact) => (
            <Card
              key={fact.label}
              variant={isPremium ? "premium" : "default"}
              className="p-4 flex flex-col gap-1"
            >
              <span className="text-xs text-text-muted">{fact.label}</span>
              <span
                className={clsx(
                  "text-lg font-semibold tabular-nums",
                  isPremium ? "text-ink" : "text-text"
                )}
              >
                {fact.value}
              </span>
            </Card>
          ))}
        </div>
      )}

      {/* Narrative sections */}
      {narrativeSections.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {narrativeSections.map((sec) => (
            <DetailSection
              key={sec.title}
              title={sec.title}
              body={sec.body}
              isPremium={isPremium}
            />
          ))}
        </div>
      )}

      {/* Shareholding & Funding History */}
      {(s.shareholding?.length > 0 || s.funding_history?.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {s.shareholding?.length > 0 && (
            <Card
              variant={isPremium ? "premium" : "default"}
              className="p-5 flex flex-col gap-4"
            >
              <h2
                className={clsx(
                  "text-sm font-semibold",
                  isPremium ? "text-ink" : "text-text"
                )}
              >
                Shareholding
              </h2>
              <ShareholdingBar shareholding={s.shareholding} />
            </Card>
          )}

          {s.funding_history?.length > 0 && (
            <Card
              variant={isPremium ? "premium" : "default"}
              className="p-5 flex flex-col gap-3"
            >
              <h2
                className={clsx(
                  "text-sm font-semibold",
                  isPremium ? "text-ink" : "text-text"
                )}
              >
                Funding History
              </h2>
              <ul className="divide-y divide-border-soft">
                {s.funding_history.map((round, idx) => (
                  <li
                    key={`${round.round_name}-${idx}`}
                    className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-4 text-sm"
                  >
                    <div className="flex flex-col">
                      <span
                        className={clsx(
                          "font-medium",
                          isPremium ? "text-ink" : "text-text"
                        )}
                      >
                        {round.round_name}
                      </span>
                      {round.investors && (
                        <span className="text-xs text-text-muted">
                          {round.investors}
                        </span>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span
                        className={clsx(
                          "font-semibold tabular-nums",
                          isPremium ? "text-ink" : "text-text"
                        )}
                      >
                        {formatInrPaise(round.amount)}
                      </span>
                      {round.raised_on && (
                        <p className="text-xs text-text-muted">
                          {formatDate(round.raised_on)}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      {/* Attachments & Pitch Video */}
      {hasAttachments && (
        <Card
          variant={isPremium ? "premium" : "default"}
          className="p-5 flex flex-col gap-4"
        >
          <h2
            className={clsx(
              "text-sm font-semibold",
              isPremium ? "text-ink" : "text-text"
            )}
          >
            Documents &amp; Pitch Video
          </h2>

          <div className="flex flex-wrap gap-3">
            {deckProtected && (
              <Button
                variant="secondary"
                size="sm"
                loading={loadingFileKey === "deck"}
                onClick={() => handleOpenProtectedFile("deck", s.deck_url)}
              >
                <FileText size={16} aria-hidden="true" />
                View Pitch Deck
              </Button>
            )}
            {deckExternal && (
              <a
                href={deckExternal}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] rounded-md border border-border bg-surface px-3.5 py-2 text-sm font-medium text-text hover:bg-surface-muted"
              >
                <FileText size={16} aria-hidden="true" />
                View Pitch Deck
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}

            {finProtected && (
              <Button
                variant="secondary"
                size="sm"
                loading={loadingFileKey === "financials"}
                onClick={() =>
                  handleOpenProtectedFile("financials", s.financials_url)
                }
              >
                <FileText size={16} aria-hidden="true" />
                View Financials
              </Button>
            )}
            {finExternal && (
              <a
                href={finExternal}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] rounded-md border border-border bg-surface px-3.5 py-2 text-sm font-medium text-text hover:bg-surface-muted"
              >
                <FileText size={16} aria-hidden="true" />
                View Financials
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}

            {videoExternal && (
              <a
                href={videoExternal}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 min-h-[44px] rounded-md border border-border bg-surface px-3.5 py-2 text-sm font-medium text-text hover:bg-surface-muted"
              >
                <Play size={16} aria-hidden="true" />
                Watch Pitch Video
                <ExternalLink size={14} aria-hidden="true" />
              </a>
            )}
            {videoProtected && !videoState.loaded && (
              <Button
                variant="secondary"
                size="sm"
                loading={loadingFileKey === "video"}
                onClick={() => handleLoadVideo(s.video_url)}
              >
                <Play size={16} aria-hidden="true" />
                Load Pitch Video
              </Button>
            )}
          </div>

          {videoState.loaded && videoState.blobUrl && (
            <div className="pt-2">
              <video
                controls
                src={videoState.blobUrl}
                className="w-full max-w-2xl rounded-lg border border-border bg-ink"
              />
            </div>
          )}
        </Card>
      )}

      {/* Sticky mobile bottom action bar */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t border-border bg-surface px-4 py-3 shadow-md">
        {actionControls}
      </div>

      {/* Express Interest Modal */}
      <Modal
        open={interestModalOpen}
        initialFocusRef={interestInput}
        onClose={() => {
          if (!expressInterestMutation.isPending) {
            closeInterest();
          }
        }}
        title={`Express interest in ${s.company_name || "this startup"}`}
        description="Send an introduction note to the founder. Contact details are revealed only if the founder accepts."
        footer={
          <>
            <Button
              variant="secondary"
              disabled={expressInterestMutation.isPending}
              onClick={closeInterest}
            >
              Cancel
            </Button>
            <Button
              variant="cta"
              loading={expressInterestMutation.isPending}
              onClick={() => {
                if (interestMessage.length > 500) {
                  setInterestFormError("Message must be 500 characters or fewer.");
                  return;
                }
                setInterestFormError("");
                expressInterestMutation.mutate(interestMessage);
              }}
            >
              Send Interest
            </Button>
          </>
        }
      >
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="interest-message"
              className="text-sm font-medium text-text"
            >
              Optional message
            </label>
            <span className="text-xs text-text-muted tabular-nums">
              {interestMessage.length} / 500
            </span>
          </div>
          <textarea
            ref={interestInput}
            id="interest-message"
            rows={4}
            maxLength={500}
            value={interestMessage}
            onChange={(e) => setInterestMessage(e.target.value)}
            placeholder="Share your investment thesis or what you would like to discuss"
            className="w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text placeholder:text-text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          />
          <p className="text-xs text-text-muted">
            Note: Emails and phone numbers are automatically removed from your
            message.
          </p>
          {interestFormError && (
            <p className="text-xs text-risk-text" role="alert">
              {interestFormError}
            </p>
          )}
        </div>
      </Modal>

      <ReportModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        targetStartupId={s.id}
        targetLabel={s.company_name || `Startup #${s.id}`}
      />
    </div>
  );
}
