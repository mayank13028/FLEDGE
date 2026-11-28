import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bell,
  ClipboardCheck,
  Clock,
  Eye,
  HeartHandshake,
  Users,
} from "lucide-react";
import { api } from "../../lib/api";
import { formatDate, formatNumber } from "../../lib/format";
import {
  Button,
  Card,
  EmptyState,
  ProgressBar,
  Skeleton,
  SkeletonText,
} from "../../components/ui";
import { AIScore, CategoryBadge, StatusBadge } from "../../components/domain";

function getNextStep(status, completionPct) {
  if (status === "under_review") {
    return {
      title: "AI evaluation in progress",
      description:
        "Your profile is currently under review. Profile editing is locked until evaluation finishes.",
      ctaLabel: "Check Review Status",
      to: "/founder/ai-evaluation",
      tone: "border-primary/40 bg-primary-tint/50",
    };
  }
  if (status === "live") {
    return {
      title: "Your startup is live",
      description:
        "Verified investors can now discover your profile. Review your AI scorecard or respond to incoming interests.",
      ctaLabel: "View AI Results",
      to: "/founder/ai-evaluation",
      tone: "border-success-text/30 bg-success-tint/40",
    };
  }
  if (status === "needs_improvement") {
    return {
      title: "Profile needs improvement",
      description:
        "Your AI evaluation flagged missing fields or low data completeness. Address the feedback and re-submit.",
      ctaLabel: "View Feedback",
      to: "/founder/ai-evaluation",
      tone: "border-risk-text/30 bg-risk-tint/50",
    };
  }
  if (completionPct >= 96) {
    return {
      title: "Ready for AI Review",
      description:
        completionPct < 100
          ? "All required fields are complete (96%). You can submit now, or optionally add a pitch video link for +4%."
          : "Your profile is 100% complete. Submit it for AI evaluation to go live in the investor directory.",
      ctaLabel: "Go to AI Evaluation",
      to: "/founder/ai-evaluation",
      tone: "border-ink/25 bg-ai-bg/50",
    };
  }
  return {
    title: "Finish your startup profile",
    description: `Your profile is ${Math.round(completionPct)}% complete. Complete all required fields (96% without pitch video) to submit for AI review.`,
    ctaLabel: "Continue Profile Builder",
    to: "/founder/profile",
    tone: "border-border bg-surface-muted",
  };
}

export default function FounderDashboardPage() {
  const dashboardQuery = useQuery({
    queryKey: ["founder", "dashboard"],
    queryFn: async () => {
      const res = await api.get("/founder/dashboard");
      if (res.error) throw res.error;
      return res.data;
    },
  });

  if (dashboardQuery.isLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-6">
        <Skeleton className="h-8 w-56" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-28 rounded-xl" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Skeleton className="h-52 rounded-xl" />
          <Skeleton className="h-52 rounded-xl" />
        </div>
        <SkeletonText lines={4} />
      </div>
    );
  }

  if (dashboardQuery.error || !dashboardQuery.data) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <Card className="p-6 flex flex-col items-start gap-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm font-medium text-risk-text">
            {dashboardQuery.error?.message || "Unable to load founder dashboard."}
          </p>
          <Button variant="secondary" onClick={() => dashboardQuery.refetch()}>
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const d = dashboardQuery.data;
  const completionPct = Math.round(d.completion_pct ?? 0);
  const status = d.status ?? "draft";
  const notifications = Array.isArray(d.recent_notifications)
    ? d.recent_notifications
    : [];

  const isBrandNewFounder =
    completionPct === 0 &&
    status === "draft" &&
    !d.ai_evaluation &&
    (d.views_count ?? 0) === 0 &&
    (d.interests_pending ?? 0) === 0 &&
    (d.interests_accepted ?? 0) === 0 &&
    (d.interests_declined ?? 0) === 0;

  if (isBrandNewFounder) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 flex flex-col gap-6">
        <h1 className="text-2xl font-semibold text-text">Founder Dashboard</h1>
        <Card className="p-8">
          <EmptyState
            title="Start your Fledge profile"
            description="Complete your startup profile across 20 weighted fields to receive an AI evaluation and connect with verified investors."
            action={
              <Link
                to="/founder/profile"
                className="inline-flex items-center justify-center min-h-[44px] rounded-md bg-primary px-5 py-2 text-sm font-medium text-white hover:bg-primary-dark"
              >
                Create Startup Profile
              </Link>
            }
          />
        </Card>
      </div>
    );
  }

  const nextStep = getNextStep(status, completionPct);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col gap-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border-soft pb-5">
        <div className="flex flex-col gap-1">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-text">
              Founder Dashboard
            </h1>
            <StatusBadge status={status} />
          </div>
          <p className="text-sm text-text-muted">
            Track profile readiness, AI evaluation, and investor interest
          </p>
        </div>

        <Link
          to="/founder/profile"
          className="inline-flex items-center justify-center min-h-[44px] rounded-md border border-border bg-surface px-4 py-2 text-sm font-medium text-text hover:bg-surface-muted w-fit"
        >
          Open Profile Builder
        </Link>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-text-muted">
              Profile Completion
            </span>
            <StatusBadge status={status} />
          </div>
          <ProgressBar
            value={completionPct}
            tone={completionPct === 100 ? "success" : "primary"}
          />
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-medium">Profile Views</span>
            <Eye size={16} aria-hidden="true" />
          </div>
          <p className="text-2xl font-semibold text-text tabular-nums">
            {formatNumber(d.views_count ?? 0)}
          </p>
          <p className="text-xs text-text-muted">Total investor views</p>
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-medium">Unique Investors</span>
            <Users size={16} aria-hidden="true" />
          </div>
          <p className="text-2xl font-semibold text-text tabular-nums">
            {formatNumber(d.unique_investors_viewed ?? 0)}
          </p>
          <p className="text-xs text-text-muted">Distinct organisations viewed</p>
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-medium">Interests</span>
            <HeartHandshake size={16} aria-hidden="true" />
          </div>
          <div className="grid grid-cols-3 gap-2 pt-1 text-center">
            <div className="rounded-md bg-surface-muted px-2 py-1.5 border border-border-soft">
              <p className="text-base font-semibold text-text tabular-nums">
                {d.interests_pending ?? 0}
              </p>
              <p className="text-[11px] text-text-muted">Pending</p>
            </div>
            <div className="rounded-md bg-success-tint px-2 py-1.5 border border-success-text/20">
              <p className="text-base font-semibold text-success-text tabular-nums">
                {d.interests_accepted ?? 0}
              </p>
              <p className="text-[11px] text-success-text">Accepted</p>
            </div>
            <div className="rounded-md bg-surface-muted px-2 py-1.5 border border-border-soft">
              <p className="text-base font-semibold text-text-muted tabular-nums">
                {d.interests_declined ?? 0}
              </p>
              <p className="text-[11px] text-text-muted">Declined</p>
            </div>
          </div>
          <Link
            to="/founder/interests"
            className="text-xs font-medium text-primary hover:underline pt-1 inline-flex items-center gap-1"
          >
            Manage interests
            <ArrowRight size={12} aria-hidden="true" />
          </Link>
        </Card>
      </div>

      {/* Next Step + AI Evaluation Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className={`p-6 flex flex-col justify-between gap-4 ${nextStep.tone}`}>
          <div className="flex flex-col gap-2">
            <div className="flex items-center gap-2 text-xs font-medium text-text-muted">
              <Clock size={14} aria-hidden="true" />
              Next step
            </div>
            <h2 className="text-lg font-semibold text-text">{nextStep.title}</h2>
            <p className="text-sm text-text leading-relaxed">
              {nextStep.description}
            </p>
          </div>
          <div>
            <Link
              to={nextStep.to}
              className="inline-flex items-center gap-2 min-h-[44px] rounded-md bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-dark"
            >
              {nextStep.ctaLabel}
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </Card>

        <Card className="p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ClipboardCheck size={18} className="text-primary" aria-hidden="true" />
              <h2 className="text-base font-semibold text-text">
                AI Evaluation
              </h2>
            </div>
            {d.ai_evaluation?.category && (
              <CategoryBadge category={d.ai_evaluation.category} />
            )}
          </div>

          {d.ai_evaluation ? (
            <div className="flex flex-col gap-3">
              <AIScore score={d.ai_evaluation.total_score} />
              {d.ai_evaluation.summary && (
                <p className="text-sm text-text-muted line-clamp-3">
                  {d.ai_evaluation.summary}
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-text-muted">
              No active AI evaluation yet. Complete your profile and submit it
              for review to receive a rubric score and category.
            </p>
          )}

          <div>
            <Link
              to="/founder/ai-evaluation"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline min-h-[44px]"
            >
              Go to AI Evaluation
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </Card>
      </div>

      {/* Recent Notifications */}
      <Card className="p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Bell size={18} className="text-primary" aria-hidden="true" />
            <h2 className="text-base font-semibold text-text">
              Recent Notifications
            </h2>
          </div>
          <Link
            to="/notifications"
            className="text-sm font-medium text-primary hover:underline"
          >
            View all
          </Link>
        </div>

        {notifications.length === 0 ? (
          <p className="text-sm text-text-muted py-4">
            No notifications yet. Activity from AI reviews and investors will
            appear here.
          </p>
        ) : (
          <ul className="divide-y divide-border-soft">
            {notifications.map((n) => (
              <li
                key={n.id}
                className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  {!n.is_read && (
                    <span
                      className="mt-1.5 h-2 w-2 rounded-full bg-primary shrink-0"
                      aria-label="Unread"
                    />
                  )}
                  <p className="text-sm text-text break-words">{n.message}</p>
                </div>
                <span className="text-xs text-text-muted shrink-0 whitespace-nowrap">
                  {formatDate(n.created_at) ?? ""}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
