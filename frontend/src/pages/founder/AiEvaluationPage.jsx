import { SpotlightConsent } from "./SpotlightConsent";
import { EvaluationFan } from "../../components/domain/EvaluationFan";
import { useEffect, useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Info,
  Lightbulb,
  Lock,
  RefreshCw,
} from "lucide-react";
import { api } from "../../lib/api";
import { criterionLabel, formatDate } from "../../lib/format";
import {
  Button,
  Card,
  EmptyState,
  ProgressBar,
  Skeleton,
  SkeletonText,
  useToast,
} from "../../components/ui";
import { AIScore, CategoryBadge, StatusBadge } from "../../components/domain";

const POLL_INTERVAL_MS = 4000;
const POLL_MAX_MS = 5 * 60 * 1000;
const HISTORY_LIMIT = 10;

const FIELD_LABELS = {
  company_name: "Company name",
  sector: "Sector",
  stage: "Stage",
  location: "Location",
  problem: "Problem statement",
  solution: "Solution",
  target_market: "Target market",
  business_model: "Business model",
  revenue: "Revenue",
  users_count: "Users count",
  team_size: "Team size",
  ask_amount: "Ask amount",
  equity_offered: "Equity offered",
  use_of_funds: "Use of funds",
  roadmap_1y: "1-year roadmap",
  roadmap_3y: "3-year roadmap",
  growth_plan: "Growth plan",
  competitors: "Competitors",
  shareholding: "Shareholding",
  video_url: "Pitch video",
};

function labelForKey(map, key) {
  if (map[key]) return map[key];
  return String(key)
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function CriterionRow({ id, name, score, reason }) {
  const numScore = Number(score ?? 0);
  const clamped = Math.min(10, Math.max(0, numScore));
  const pct = Math.round((clamped / 10) * 100);
  const fillClass =
    clamped >= 7
      ? "bg-success-text"
      : clamped >= 4.5
        ? "bg-primary"
        : "bg-accent border-r border-ink";

  return (
    <div id={id} tabIndex={-1} className="criterion-row py-3.5 border-b border-border-soft last:border-b-0 flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm font-medium text-text">{name}</span>
        <span className="text-sm font-semibold text-text tabular-nums">
          {Number.isInteger(clamped) ? clamped : clamped.toFixed(1)} / 10
        </span>
      </div>
      <div
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${name}: ${clamped} out of 10`}
        className="h-2 w-full overflow-hidden rounded-full bg-border-soft border border-border"
      >
        <div
          className={`h-full transition-[width] duration-300 ${fillClass}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      {reason && <p className="text-xs text-text-muted leading-relaxed">{reason}</p>}
    </div>
  );
}

function EvaluationDetails({ evaluation, categoryOverride }) {
  const chartId = useId();
  if (!evaluation) return null;
  const effectiveCategory = categoryOverride ?? evaluation.category ?? "normal";
  const criteriaEntries = Object.entries(evaluation.criteria_scores ?? {});
  const reasons = evaluation.criteria_reasons ?? {};
  const strengths = Array.isArray(evaluation.strengths) ? evaluation.strengths : [];
  const risks = Array.isArray(evaluation.risks) ? evaluation.risks : [];
  const tips = Array.isArray(evaluation.improvement_tips)
    ? evaluation.improvement_tips
    : [];
  const missingFields = Array.isArray(evaluation.missing_fields)
    ? evaluation.missing_fields
    : [];
  const requiredMissingFields = missingFields.filter((f) => f !== "video_url");
  const videoOptionalMissing = missingFields.includes("video_url");
  const allTips = videoOptionalMissing
    ? [...tips, "Optional: Add a pitch video link in your profile (+4% completion) to give investors more context."]
    : tips;
  const completenessPct = Math.round(
    Math.min(1, Math.max(0, Number(evaluation.data_completeness ?? 0))) * 100
  );

  return (
    <div className="flex flex-col gap-6">
      {/* Score + Category + Completeness */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Card className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-text">Overall AI Score</h2>
            <CategoryBadge category={effectiveCategory} />
          </div>
          {criteriaEntries.length > 0 && evaluation.total_score != null ? (
            <EvaluationFan entries={criteriaEntries} total={evaluation.total_score} chartId={chartId} />
          ) : (
            <AIScore score={evaluation.total_score} />
          )}
          {categoryOverride && (
            <p className="text-xs text-text-muted">
              Category set to <strong className="text-ink">{categoryOverride}</strong> by
              platform review (AI suggested {evaluation.category}).
            </p>
          )}
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-text">Data Completeness</h2>
            <p className="text-xs text-text-muted">
              Evaluated from submitted profile fields and supporting context.
            </p>
          </div>
          <ProgressBar
            value={completenessPct}
            label="Profile data completeness"
            tone={completenessPct >= 60 ? "primary" : "ai"}
          />
        </Card>
      </div>

      {/* Summary in --ai-bg box */}
      {evaluation.summary && (
        <div className="rounded-xl bg-ai-bg text-ink border border-ink/25 p-5">
          <p className="text-xs font-semibold text-ink mb-1.5">
            AI evaluation summary
          </p>
          <p className="text-sm leading-relaxed text-ink">{evaluation.summary}</p>
        </div>
      )}

      {/* Criteria breakdown */}
      {criteriaEntries.length > 0 && (
        <Card className="p-5">
          <h2 className="text-base font-semibold text-text mb-2">
            Criteria Breakdown
          </h2>
          <div>
            {criteriaEntries.map(([key, score]) => (
              <CriterionRow
                key={key}
                id={`${chartId}-${key}`}
                name={criterionLabel(key)}
                score={score}
                reason={reasons[key]}
              />
            ))}
          </div>
        </Card>
      )}

      {/* Strengths & Risks */}
      {(strengths.length > 0 || risks.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {strengths.length > 0 && (
            <Card className="p-5 border-success-text/30 bg-success-tint/40">
              <div className="flex items-center gap-2 mb-3 text-success-text">
                <CheckCircle2 size={18} aria-hidden="true" />
                <h2 className="text-sm font-semibold">Strengths</h2>
              </div>
              <ul className="flex flex-col gap-2 text-sm text-text">
                {strengths.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 rounded-full bg-success-text shrink-0"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {risks.length > 0 && (
            <Card className="p-5 border-risk-text/30 bg-risk-tint">
              <div className="flex items-center gap-2 mb-3 text-risk-text">
                <AlertTriangle size={18} aria-hidden="true" />
                <h2 className="text-sm font-semibold">Risks</h2>
              </div>
              <ul className="flex flex-col gap-2 text-sm text-risk-text">
                {risks.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <AlertTriangle
                      size={14}
                      className="mt-0.5 shrink-0"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="font-medium">Risk:</strong> {item}
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      {/* Improvement tips & Missing fields */}
      {(allTips.length > 0 || requiredMissingFields.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {allTips.length > 0 && (
            <Card className="p-5">
              <div className="flex items-center gap-2 mb-3 text-primary">
                <Lightbulb size={18} aria-hidden="true" />
                <h2 className="text-sm font-semibold text-text">
                  Improvement Tips
                </h2>
              </div>
              <ul className="flex flex-col gap-2 text-sm text-text">
                {allTips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      className="mt-1.5 h-1.5 w-1.5 rounded-full bg-primary shrink-0"
                      aria-hidden="true"
                    />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {requiredMissingFields.length > 0 && (
            <Card className="p-5 border-risk-text/30">
              <h2 className="text-sm font-semibold text-text mb-2">
                Missing or Incomplete Fields
              </h2>
              <p className="text-xs text-text-muted mb-3">
                Update these sections in your profile builder before re-submitting.
              </p>
              <div className="flex flex-wrap gap-2">
                {requiredMissingFields.map((field) => (
                  <Link
                    key={field}
                    to="/founder/profile"
                    className="inline-flex items-center rounded-md border border-primary/40 bg-primary-tint px-2.5 py-1 text-xs font-medium text-primary hover:bg-primary hover:text-white transition-colors min-h-[32px]"
                  >
                    {labelForKey(FIELD_LABELS, field)}
                  </Link>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Small print metadata */}
      <p className="text-xs text-text-muted">
        Model: {evaluation.model_name ?? "—"} · Rubric:{" "}
        {evaluation.rubric_version ?? "—"}
        {evaluation.created_at
          ? ` · Evaluated ${formatDate(evaluation.created_at)}`
          : ""}
      </p>
    </div>
  );
}

function HistoryItem({ item }) {
  const [open, setOpen] = useState(false);

  return (
    <Card className="overflow-hidden">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-4 px-5 py-4 text-left hover:bg-surface-muted transition-colors min-h-[44px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-primary"
      >
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <span className="text-sm font-semibold text-text tabular-nums">
            {Math.round(item.total_score ?? 0)} / 100
          </span>
          <CategoryBadge category={item.category} />
          <span className="text-xs text-text-muted">
            {formatDate(item.created_at) ?? "Unknown date"}
          </span>
        </div>
        <span className="text-text-muted shrink-0" aria-hidden="true">
          {open ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </span>
      </button>

      {open && (
        <div className="px-5 pb-5 pt-2 border-t border-border-soft bg-surface">
          <EvaluationDetails evaluation={item} />
        </div>
      )}
    </Card>
  );
}

export default function AiEvaluationPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const [historyPage, setHistoryPage] = useState(1);
  const [pollTimedOut, setPollTimedOut] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const reviewStartedAtRef = useRef(null);

  const profileQuery = useQuery({
    queryKey: ["founder", "profile"],
    queryFn: async () => {
      const res = await api.get("/founder/profile");
      if (res.error) throw res.error;
      return res.data;
    },
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (status !== "under_review") return false;
      if (!reviewStartedAtRef.current) {
        reviewStartedAtRef.current = Date.now();
      }
      if (Date.now() - reviewStartedAtRef.current >= POLL_MAX_MS) {
        return false;
      }
      return POLL_INTERVAL_MS;
    },
  });

  const profile = profileQuery.data;
  const status = profile?.status;

  useEffect(() => {
    if (status === "under_review") {
      if (!reviewStartedAtRef.current) {
        reviewStartedAtRef.current = Date.now();
      }
      const remaining = POLL_MAX_MS - (Date.now() - reviewStartedAtRef.current);
      if (remaining <= 0) {
        setPollTimedOut(true);
        return;
      }
      setPollTimedOut(false);
      const timer = setTimeout(() => {
        setPollTimedOut(true);
      }, remaining);
      return () => clearTimeout(timer);
    }
    reviewStartedAtRef.current = null;
    setPollTimedOut(false);
    if (status && status !== "under_review") {
      queryClient.invalidateQueries({ queryKey: ["founder", "ai-evaluation-history"] });
    }
  }, [status, queryClient]);

  const historyQuery = useQuery({
    queryKey: ["founder", "ai-evaluation-history", historyPage],
    enabled: Boolean(profile),
    queryFn: async () => {
      const res = await api.get(
        `/founder/ai-evaluation/history?page=${historyPage}&limit=${HISTORY_LIMIT}`
      );
      if (res.error) throw res.error;
      return { items: res.data ?? [], meta: res.meta };
    },
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const res = await api.post("/founder/profile/submit", {});
      if (res.error) throw res.error;
      return res.data;
    },
    onSuccess: () => {
      setSubmitError(null);
      reviewStartedAtRef.current = Date.now();
      setPollTimedOut(false);
      toast("Profile submitted for AI review.", "success");
      queryClient.invalidateQueries({ queryKey: ["founder", "profile"] });
      queryClient.invalidateQueries({ queryKey: ["founder", "ai-evaluation-history"] });
    },
    onError: (err) => {
      if (err?.code === "REVIEW_IN_PROGRESS") {
        setSubmitError(
          "An AI evaluation is already in progress. Profile edits and new submissions are locked until it completes."
        );
      } else if (err?.code === "INCOMPLETE_PROFILE") {
        const missing = Array.isArray(err.details)
          ? err.details.map((f) => labelForKey(FIELD_LABELS, f)).join(", ")
          : "";
        setSubmitError(
          missing
            ? `Complete all required fields before submitting: ${missing}.`
            : err.message || "Complete all required fields before submitting."
        );
      } else {
        setSubmitError(err?.message || "Could not submit profile for AI review.");
      }
      toast(err?.message || "Submission failed.", "error");
    },
  });

  if (profileQuery.isLoading) {
    return (
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-64 w-full rounded-xl" />
        <SkeletonText lines={4} />
      </div>
    );
  }

  if (profileQuery.error?.code === "NOT_FOUND") {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <EmptyState
          title="No startup profile yet"
          description="Create and complete your startup profile before submitting it for AI evaluation."
          action={
            <Link
              to="/founder/profile"
              className="inline-flex items-center justify-center min-h-[44px] rounded-md bg-primary px-5 py-2 text-sm font-medium text-white hover:bg-primary-dark"
            >
              Go to Profile Builder
            </Link>
          }
        />
      </div>
    );
  }

  if (profileQuery.error) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <Card className="p-6 flex flex-col items-start gap-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm font-medium text-risk-text">
            {profileQuery.error.message || "Unable to load AI evaluation status."}
          </p>
          <Button
            variant="secondary"
            onClick={() => profileQuery.refetch()}
          >
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const completionPct = Math.round(profile?.completion_pct ?? 0);
  const isUnderReview = status === "under_review";
  const canSubmit = completionPct >= 96 && !isUnderReview;
  const hasPriorResult = Boolean(profile?.ai_evaluation) || status === "live" || status === "needs_improvement";

  const historyItems = historyQuery.data?.items ?? [];
  const historyMeta = historyQuery.data?.meta;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-8">
      {/* Header + Submit CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border-soft pb-6">
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-text">AI Evaluation</h1>
            {status && <StatusBadge status={status} />}
          </div>
          <p className="text-sm text-text-muted">
            Automated rubric scoring and readiness feedback for{" "}
            <span className="font-medium text-text">
              {profile?.company_name || "your startup"}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isUnderReview && (
            <Link
              to="/founder/profile"
              className="inline-flex items-center justify-center min-h-[44px] rounded-md border border-border bg-surface px-4 py-2 text-sm font-medium text-text hover:bg-surface-muted transition-colors"
            >
              Edit Profile
            </Link>
          )}
          <Button
            variant="cta"
            disabled={!canSubmit}
            loading={submitMutation.isPending}
            onClick={() => submitMutation.mutate()}
          >
            Submit for AI Review
          </Button>
        </div>
      </div>

      {/* Warning before edits that reset status to draft */}
      {hasPriorResult && !isUnderReview && (
        <div
          role="note"
          className="flex items-start gap-3 rounded-xl border border-border bg-surface-muted px-4 py-3 text-sm text-text"
        >
          <Info size={18} className="mt-0.5 shrink-0 text-primary" aria-hidden="true" />
          <p>
            Editing your startup profile resets its status to{" "}
            <strong className="font-medium">draft</strong> and clears your current AI
            evaluation until you submit again.
          </p>
        </div>
      )}

      {/* Submit preconditions / errors */}
      {!isUnderReview && completionPct < 96 && (
        <Card className="p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-surface-muted">
          <div className="flex-1">
            <p className="text-sm font-medium text-text">
              Complete all required profile fields (96%) before submitting for AI review.
            </p>
            <p className="text-xs text-text-muted mt-0.5">
              Currently at {completionPct}%. Pitch video is optional (+4%).
            </p>
          </div>
          <Link
            to="/founder/profile"
            className="inline-flex items-center justify-center min-h-[44px] rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark shrink-0"
          >
            Complete Profile
          </Link>
        </Card>
      )}

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-risk-text/40 bg-risk-tint px-4 py-3 text-sm text-risk-text"
        >
          <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
          <p>{submitError}</p>
        </div>
      )}

      {/* Under Review indeterminate polling banner */}
      {isUnderReview && (
        <Card
          role="status"
          aria-live="polite"
          className="p-6 border-primary/40 bg-primary-tint/50 flex flex-col gap-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-3">
              {!pollTimedOut ? (
                <RefreshCw
                  size={20}
                  className="mt-0.5 shrink-0 text-primary animate-spin motion-reduce:animate-none"
                  aria-hidden="true"
                />
              ) : (
                <Clock
                  size={20}
                  className="mt-0.5 shrink-0 text-text-muted"
                  aria-hidden="true"
                />
              )}
              <div className="flex flex-col gap-1">
                <p className="text-base font-semibold text-text">
                  {pollTimedOut
                    ? "Evaluation is taking longer than expected"
                    : "AI evaluation in progress"}
                </p>
                <p className="text-sm text-text-muted">
                  {pollTimedOut
                    ? "Automatic polling paused after 5 minutes. Use Refresh status to check again."
                    : "Your startup is being evaluated against the Fledge rubric. Checking status every 4 seconds."}
                </p>
              </div>
            </div>

            {pollTimedOut && (
              <Button
                variant="secondary"
                onClick={() => profileQuery.refetch()}
                loading={profileQuery.isFetching}
              >
                <RefreshCw size={16} aria-hidden="true" />
                Refresh status
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2 rounded-lg border border-border bg-surface px-3.5 py-2.5 text-xs text-text-muted">
            <Lock size={14} className="shrink-0 text-text-muted" aria-hidden="true" />
            <span>
              Profile edits are locked while the evaluation is under review (409
              REVIEW_IN_PROGRESS).
            </span>
          </div>
        </Card>
      )}

      <SpotlightConsent status={status} />

      {/* Current AI Evaluation Results */}
      {profile?.ai_evaluation ? (
        <section aria-labelledby="current-eval-heading" className="flex flex-col gap-4">
          <h2 id="current-eval-heading" className="text-lg font-semibold text-text">
            Current Evaluation
          </h2>
          <EvaluationDetails
            evaluation={profile.ai_evaluation}
            categoryOverride={profile.category_override}
          />
        </section>
      ) : (
        !isUnderReview && (
          <Card className="p-6">
            <EmptyState
              title="No active evaluation"
              description={
                completionPct >= 96
                  ? "Your profile is ready. Click Submit for AI Review to run an evaluation."
                  : "Complete all required profile fields and submit for AI Review."
              }
            />
          </Card>
        )
      )}

      {/* Evaluation History */}
      <section aria-labelledby="eval-history-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 id="eval-history-heading" className="text-lg font-semibold text-text">
            Evaluation History
          </h2>
          {historyMeta && historyMeta.total > 0 && (
            <span className="text-xs text-text-muted tabular-nums">
              Page {historyMeta.page} of {historyMeta.totalPages} ({historyMeta.total}{" "}
              total)
            </span>
          )}
        </div>

        {historyQuery.isLoading ? (
          <div className="flex flex-col gap-3">
            <Skeleton className="h-14 w-full rounded-xl" />
            <Skeleton className="h-14 w-full rounded-xl" />
          </div>
        ) : historyQuery.error ? (
          <Card className="p-5 text-sm text-risk-text bg-risk-tint border-risk-text/30">
            {historyQuery.error.message || "Failed to load evaluation history."}
          </Card>
        ) : historyItems.length === 0 ? (
          <Card className="p-6">
            <EmptyState
              title="No past evaluations"
              description="Submitted evaluations will appear here once completed."
            />
          </Card>
        ) : (
          <div className="flex flex-col gap-3">
            {historyItems.map((item, idx) => (
              <HistoryItem
                key={`${item.created_at ?? "eval"}-${idx}`}
                item={item}
              />
            ))}

            {historyMeta && historyMeta.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={historyPage <= 1}
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="text-xs text-text-muted tabular-nums">
                  Page {historyMeta.page} of {historyMeta.totalPages}
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={historyPage >= historyMeta.totalPages}
                  onClick={() => setHistoryPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
