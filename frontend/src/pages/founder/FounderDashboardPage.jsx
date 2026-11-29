import { CompanyLogo } from "../../components/domain/CompanyLogo";
import { founderInterestsQuery } from "../../lib/founderInterests";
import { useId, useState } from "react";
import { EvaluationFan } from "../../components/domain/EvaluationFan";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bell,
  ClipboardCheck,
  Eye,
  HeartHandshake,
  Users,
} from "lucide-react";
import { api } from "../../lib/api";
import { criterionLabel, formatDate, formatNumber } from "../../lib/format";
import {
  Button,
  Card,
  Skeleton,
  SkeletonText,
} from "../../components/ui";
import { AIScore, CategoryBadge, StatusBadge } from "../../components/domain";

function ReviewedProfile({ evaluation }) {
  const id = useId();
  const [selected, select] = useState(null);
  const entries = Object.entries(evaluation.criteria_scores);
  const key = entries.find(([name]) => name === selected)?.[0] ?? entries[0][0];
  return (
    <figure className="reviewed-profile">
      <EvaluationFan entries={entries} total={evaluation.total_score} chartId={id} onChoose={select} />
      <figcaption id={id} aria-live="polite">
        <strong>{criterionLabel(key)} · {evaluation.criteria_scores[key]} / 10</strong>
        <p>{evaluation.criteria_reasons?.[key] || "No written reason available for this criterion."}</p>
      </figcaption>
    </figure>
  );
}

function Introductions() {
  const query = useQuery(founderInterestsQuery(1));
  return (
    <section className="introductions">
      <header><h2>Investor introductions</h2><Link to="/founder/interests">View all interests</Link></header>
      {query.isLoading ? <SkeletonText lines={3} /> : query.error ? (
        <Button variant="secondary" onClick={() => query.refetch()}>Retry introductions</Button>
      ) : query.data.items.length ? (
        <ul>{query.data.items.slice(0, 3).map(item => (
          <li key={item.id}>
            <div><strong><Link className="text-primary" to="/founder/interests" state={{ interestId: item.id }}>{item.investor?.organisation_name || "Verified investor"}</Link></strong><time dateTime={item.created_at}>{formatDate(item.created_at)}</time></div>
            <p className="line-clamp-2">{item.message || "Expressed interest in your startup."}</p>
            <StatusBadge status={item.status} />
          </li>
        ))}</ul>
      ) : <p>Investor introductions will appear here when someone expresses interest in your startup.</p>}
    </section>
  );
}

function getNextStep(status, completionPct, pendingInterests) {
  if (status === "under_review") {
    return {
      title: "AI evaluation in progress",
      description:
        "Your profile is currently under review. Profile editing is locked until evaluation finishes.",
      ctaLabel: "Check Review Status",
      to: "/founder/ai-evaluation",

    };
  }
  if (status === "live" && pendingInterests > 0) {
    return {
      title: pendingInterests === 1 ? "One investor wants to connect" : `${formatNumber(pendingInterests)} investors want to connect`,
      description: "Read each introduction and decide whether to share your contact details.",
      ctaLabel: "Review investor interest",
      to: "/founder/interests",
    };
  }
  if (status === "live") {
    return {
      title: "Your startup is live",
      description:
        "Verified investors can now discover your profile. Review your AI scorecard or respond to incoming interests.",
      ctaLabel: "View AI Results",
      to: "/founder/ai-evaluation",

    };
  }
  if (status === "needs_improvement") {
    return {
      title: "Profile needs improvement",
      description:
        "Your AI evaluation flagged missing fields or low data completeness. Address the feedback and re-submit.",
      ctaLabel: "View Feedback",
      to: "/founder/ai-evaluation",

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

    };
  }
  return {
    title: "Finish your startup profile",
    description: "Complete the required fields to send your profile for review. You can add a pitch video whenever you’re ready.",
    ctaLabel: "Continue Profile Builder",
    to: "/founder/profile",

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

  const nextStep = getNextStep(status, completionPct, d.interests_pending ?? 0);
  return (
    <div className="role-dashboard max-w-6xl mx-auto px-4 sm:px-6 py-8">
      <header className="dashboard-lead founder-lead">
        <div>
          <div className="dashboard-context">Founder dashboard <StatusBadge status={status} /></div>
          {d.company_name && <CompanyLogo name={d.company_name} logoUrl={d.logo_url} />}
          <h1>{isBrandNewFounder ? "Start your startup profile" : nextStep.title}</h1>
          <p>{isBrandNewFounder
            ? "Introduce your company, team, and funding plans. You can save your progress and return whenever you’re ready."
            : nextStep.description}</p>
          <div className="dashboard-actions">
            <Link className="dashboard-action" to={nextStep.to}>
              {isBrandNewFounder ? "Create startup profile" : nextStep.ctaLabel}<ArrowRight size={16} aria-hidden="true" />
            </Link>
            {nextStep.to !== "/founder/profile" && <Link to="/founder/profile">Open profile</Link>}
          </div>
        </div>
        {["live", "needs_improvement"].includes(status) && d.ai_evaluation?.total_score != null && Object.keys(d.ai_evaluation.criteria_scores ?? {}).length ? (
          <ReviewedProfile evaluation={d.ai_evaluation} />
        ) : <figure className="readiness-figure">
          <svg className="completion-arc" viewBox="0 0 120 66" role="img" aria-label={`Profile completion: ${completionPct}%`}>
            <path d="M8 58a52 52 0 0 1 104 0" fill="none" stroke="var(--border-soft)" strokeWidth="7" />
            <path d="M8 58a52 52 0 0 1 104 0" fill="none" stroke="currentColor" strokeWidth="7"
              pathLength="100" strokeDasharray={`${Math.max(0, Math.min(100, completionPct))} 100`} />
            <text x="60" y="55" textAnchor="middle">{completionPct}%</text>
          </svg>
          <figcaption>Profile completion</figcaption>
        </figure>}
      </header>
      {isBrandNewFounder ? (
        <section aria-label="Getting started">
          <ol className="dashboard-journey">
            <li><strong>Build your profile</strong><p>Add your team, traction, and funding plans.</p></li>
            <li><strong>Read your evaluation</strong><p>Submit your profile to see the score and its reasons.</p></li>
            <li><strong>Meet investors</strong><p>Review interest and choose who can contact you.</p></li>
          </ol>
        </section>
      ) : <>
      {/* Stat cards */}
      <div className="metric-strip dashboard-metrics">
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

      <Introductions />
      <div className="founder-reading">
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
      </>}
    </div>
  );
}
