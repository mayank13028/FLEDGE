/**
 * StatusBadge — maps every backend enum status to a readable badge.
 *
 * Covers:
 *  ProfileStatus:      draft | under_review | live | needs_improvement
 *  Verification:       pending | approved | rejected
 *  InterestStatus:     pending | accepted | declined
 *  SubscriptionStatus: pending | active | expired | cancelled
 *  PaymentStatus:      pending | paid | failed
 *  JobStatus:          queued | running | done | failed
 *  ReportStatus:       open | reviewed | actioned | dismissed
 */
import { clsx } from "clsx";

const POSITIVE = "bg-success-tint text-success-text border border-success-text/30";
const RISK     = "bg-risk-tint text-risk-text border border-risk-text/30";
const PRIMARY  = "bg-primary-tint text-primary border border-primary/30";
const AI_TONE  = "bg-ai-bg text-ink border border-ink/40";
const MUTED    = "bg-surface-muted text-text-muted border border-border";

const STATUS_MAP = {
  // ProfileStatus
  draft:             { label: "Draft",        cls: MUTED },
  under_review:      { label: "Under Review", cls: MUTED },
  live:              { label: "Live",         cls: POSITIVE },
  needs_improvement: { label: "Needs Work",   cls: RISK },

  // Verification
  approved:  { label: "Approved", cls: POSITIVE },
  rejected:  { label: "Rejected", cls: RISK },

  // InterestStatus
  accepted:  { label: "Accepted", cls: PRIMARY },
  declined:  { label: "Declined", cls: MUTED },

  // SubscriptionStatus
  active:    { label: "Active",    cls: POSITIVE },
  expired:   { label: "Expired",   cls: MUTED },
  cancelled: { label: "Cancelled", cls: MUTED },

  // PaymentStatus
  paid:      { label: "Paid", cls: POSITIVE },

  // JobStatus
  queued:    { label: "Queued",  cls: MUTED },
  running:   { label: "Running", cls: AI_TONE },
  done:      { label: "Done",    cls: POSITIVE },

  // ReportStatus
  open:      { label: "Open",      cls: RISK },
  reviewed:  { label: "Reviewed",  cls: MUTED },
  actioned:  { label: "Actioned",  cls: PRIMARY },
  dismissed: { label: "Dismissed", cls: MUTED },

  // Shared
  pending:   { label: "Pending", cls: MUTED },
  failed:    { label: "Failed",  cls: RISK },
};

export function StatusBadge({ status, className }) {
  const cfg = STATUS_MAP[status] ?? { label: status ?? "Unknown", cls: MUTED };
  return (
    <span
      className={clsx(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium leading-none",
        cfg.cls,
        className
      )}
    >
      {cfg.label}
    </span>
  );
}
