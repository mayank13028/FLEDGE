import { StartupIndex } from "../../components/domain/StartupIndex";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Bookmark,
  Compass,
  Crown,
  Eye,
  HeartHandshake,
  ShieldCheck,
  Users,
} from "lucide-react";
import { api } from "../../lib/api";
import { formatDate, formatNumber } from "../../lib/format";
import {
  Button,
  Card,
  EmptyState,
  Skeleton,
  SkeletonText,
} from "../../components/ui";
import { StatusBadge } from "../../components/domain";
import { StartupCard } from "../../components/domain/StartupCard";

export default function InvestorDashboardPage() {
  const dashboardQuery = useQuery({
    queryKey: ["investor", "dashboard"],
    queryFn: async () => {
      const res = await api.get("/investor/dashboard");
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
        <Skeleton className="h-44 rounded-xl" />
        <SkeletonText lines={4} />
      </div>
    );
  }

  if (dashboardQuery.error || !dashboardQuery.data) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12">
        <Card className="p-6 flex flex-col items-start gap-4 border-risk-text/30 bg-risk-tint">
          <p className="text-sm font-medium text-risk-text">
            {dashboardQuery.error?.message || "Unable to load investor dashboard."}
          </p>
          <Button variant="secondary" onClick={() => dashboardQuery.refetch()}>
            Try again
          </Button>
        </Card>
      </div>
    );
  }

  const d = dashboardQuery.data;
  const counts = d.counts ?? {};
  const sub = d.subscription ?? { plan: "free", is_active: false };
  const interests = d.interests_by_status ?? {};
  const recommendations = Array.isArray(d.recommendations)
    ? d.recommendations
    : [];
  const recentlyViewed = Array.isArray(d.recently_viewed)
    ? d.recently_viewed
    : [];
  const isApproved = d.verification_status === "approved";

  return (
    <div className="role-dashboard max-w-6xl mx-auto px-4 sm:px-6 py-8 text-ink">
      <header className="dashboard-lead investor-lead">
        <div>
          <div className="dashboard-context">Investor dashboard <StatusBadge status={d.verification_status} /></div>
          <h1>{isApproved ? "Your startup shortlist" : "Investor verification"}</h1>
          <p>{isApproved
            ? "Return to the companies you’ve saved, or explore startups that match your interests."
            : "An administrator reviews your organisation and proof before startup discovery opens."}</p>
          <div className="dashboard-actions">
            <Link className="dashboard-action" to={isApproved ? "/startups" : "/investor/onboarding"}>
              {isApproved ? "Discover startups" : "View verification details"}<ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </div>
        {isApproved ? (
          <Link to="/investor/saved" className="shortlist-mark">
            <Bookmark size={20} aria-hidden="true" />
            <strong>{formatNumber(counts.saved ?? 0)}</strong>
            <span>Saved startups <ArrowRight size={14} aria-hidden="true" /></span>
          </Link>
        ) : <ShieldCheck className="verification-mark" size={72} strokeWidth={1} aria-hidden="true" />}
      </header>

      {isApproved && <>
      {recentlyViewed.length > 0 && (
        <section aria-labelledby="recent-heading" className="reading-section">
          <h2 id="recent-heading">Recently viewed</h2>
          <StartupIndex items={recentlyViewed} resume />
        </section>
      )}
      <div className="metric-strip dashboard-metrics">
        <Card className="p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-medium">Connections</span>
            <Users size={16} aria-hidden="true" />
          </div>
          <p className="text-2xl font-semibold text-ink tabular-nums">
            {formatNumber(counts.connections ?? 0)}
          </p>
          <Link
            to="/investor/connections"
            className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1"
          >
            View contacts <ArrowRight size={12} aria-hidden="true" />
          </Link>
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-medium">Recently Viewed</span>
            <Eye size={16} aria-hidden="true" />
          </div>
          <p className="text-2xl font-semibold text-ink tabular-nums">
            {formatNumber(counts.recently_viewed ?? 0)}
          </p>
          <p className="text-xs text-text-muted">Startups inspected</p>
        </Card>

        <Card className="p-5 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-text-muted">
            <span className="text-xs font-medium">Interests by Status</span>
            <HeartHandshake size={16} aria-hidden="true" />
          </div>
          <div className="grid grid-cols-3 gap-2 text-center pt-1">
            <div className="rounded-md bg-surface-muted px-2 py-1.5 border border-border-soft">
              <p className="text-base font-semibold text-ink tabular-nums">
                {interests.pending ?? 0}
              </p>
              <p className="text-[11px] text-text-muted">Pending</p>
            </div>
            <div className="rounded-md bg-success-tint px-2 py-1.5 border border-success-text/20">
              <p className="text-base font-semibold text-success-text tabular-nums">
                {interests.accepted ?? 0}
              </p>
              <p className="text-[11px] text-success-text">Accepted</p>
            </div>
            <div className="rounded-md bg-surface-muted px-2 py-1.5 border border-border-soft">
              <p className="text-base font-semibold text-text-muted tabular-nums">
                {interests.declined ?? 0}
              </p>
              <p className="text-[11px] text-text-muted">Declined</p>
            </div>
          </div>
          <Link
            to="/investor/interests"
            className="text-xs font-medium text-primary hover:underline inline-flex items-center gap-1 pt-1"
          >
            View interests <ArrowRight size={12} aria-hidden="true" />
          </Link>
        </Card>
      </div>

      {d.saved?.length > 0 && (
        <section aria-labelledby="saved-heading" className="reading-section">
          <header><h2 id="saved-heading">Saved for follow-up</h2><Link to="/investor/saved">View shortlist</Link></header>
          <StartupIndex items={d.saved} />
        </section>
      )}
      {/* Recommendations */}
      <section aria-labelledby="rec-heading" className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Compass size={18} className="text-primary" aria-hidden="true" />
            <h2 id="rec-heading" className="text-lg font-semibold text-ink">
              Recommended for you
            </h2>
          </div>
          {isApproved && (
            <Link
              to="/startups"
              className="text-sm font-medium text-primary hover:underline"
            >
              Browse all
            </Link>
          )}
        </div>

        {recommendations.length === 0 ? (
          <Card className="p-6">
            <EmptyState
              title="No recommendations yet"
              description="Add the sectors and stages you’re interested in to help shape your matches."
              action={<Link className="text-sm font-semibold text-primary underline underline-offset-4" to="/investor/onboarding">Edit investment preferences</Link>}
            />
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {recommendations.map((s) => (
              <StartupCard key={s.id} startup={s} />
            ))}
          </div>
        )}
      </section>


      </>}

      {/* Subscription Card */}
      <Card
        variant={sub.is_active ? "premium" : "default"}
        className="p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4"
      >
        <div className="flex items-start gap-3">
          <Crown
            size={20}
            className="mt-0.5 shrink-0 text-ink"
            aria-hidden="true"
          />
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-ink capitalize">
                {sub.plan === "free" ? "Free Tier" : `${sub.plan} Plan`}
              </h2>
              {sub.plan !== "free" && <StatusBadge status={sub.is_active ? "active" : "expired"} />}
            </div>
            {sub.is_active ? (
              <p className="text-sm text-ink">
                {sub.days_left != null ? `${sub.days_left} days left` : "Active"}
                {sub.end_date ? ` · Ends ${formatDate(sub.end_date)}` : ""}
                {sub.renewal_cancelled ? " (renewal cancelled)" : ""}
              </p>
            ) : (
              <p className="text-sm text-text-muted">
                Upgrade to Premium to unlock full profiles, decks, and financials
                of top-scoring startups.
              </p>
            )}
          </div>
        </div>

        <Link
          to="/investor/subscription"
          className="inline-flex items-center justify-center min-h-[44px] rounded-md bg-premium border border-ink px-4 py-2 text-sm font-medium text-ink hover:bg-premium-tint shrink-0"
        >
          {sub.is_active ? "Manage / Renew Plan" : "Upgrade to Premium"}
        </Link>
      </Card>

    </div>
  );
}
