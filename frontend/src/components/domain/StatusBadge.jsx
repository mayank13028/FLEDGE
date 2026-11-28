/**
 * StatusBadge — maps every backend enum status to a readable badge.
 *
 * Covers:
 *  ProfileStatus:    draft | under_review | live | needs_improvement
 *  Verification:     pending | approved | rejected
 *  InterestStatus:   pending | accepted | declined
 *  SubscriptionStatus: pending | active | expired | cancelled
 *  PaymentStatus:    pending | paid | failed
 *  JobStatus:        queued | running | done | failed
 *  ReportStatus:     open | reviewed | actioned | dismissed
 */
import { clsx } from "clsx";

const STATUS_MAP = {
  // ProfileStatus
  draft:             { label: "Draft",           cls: "bg-[#f5f5f4] text-[#6b7280] border border-[#d1d5db]" },
  under_review:      { label: "Under Review",    cls: "bg-[#fffbeb] text-[#b45309] border border-[#fde68a]" },
  live:              { label: "Live",             cls: "bg-[#e6f8f5] text-[#008a76] border border-success/30" },
  needs_improvement: { label: "Needs Work",      cls: "bg-[#fdf0ef] text-risk border border-risk/30" },

  // Verification
  approved:  { label: "Approved", cls: "bg-[#e6f8f5] text-[#008a76] border border-success/30" },
  rejected:  { label: "Rejected", cls: "bg-[#fdf0ef] text-risk border border-risk/30" },

  // InterestStatus (pending shared with below)
  accepted:  { label: "Accepted", cls: "bg-[#e6f1f8] text-primary border border-primary/20" },
  declined:  { label: "Declined", cls: "bg-[#f5f5f4] text-[#6b7280] border border-[#d1d5db]" },

  // SubscriptionStatus
  active:    { label: "Active",    cls: "bg-[#e6f8f5] text-[#008a76] border border-success/30" },
  expired:   { label: "Expired",   cls: "bg-[#f5f5f4] text-[#6b7280] border border-[#d1d5db]" },
  cancelled: { label: "Cancelled", cls: "bg-[#f5f5f4] text-[#6b7280] border border-[#d1d5db]" },

  // PaymentStatus
  paid:      { label: "Paid",   cls: "bg-[#e6f8f5] text-[#008a76] border border-success/30" },

  // JobStatus
  queued:    { label: "Queued",  cls: "bg-[#f5f5f4] text-[#6b7280] border border-[#d1d5db]" },
  running:   { label: "Running", cls: "bg-[#e6f1f8] text-ai border border-ai/20" },
  done:      { label: "Done",    cls: "bg-[#e6f8f5] text-[#008a76] border border-success/30" },

  // ReportStatus
  open:      { label: "Open",      cls: "bg-[#fdf0ef] text-risk border border-risk/30" },
  reviewed:  { label: "Reviewed",  cls: "bg-[#fffbeb] text-[#b45309] border border-[#fde68a]" },
  actioned:  { label: "Actioned",  cls: "bg-[#e6f1f8] text-primary border border-primary/20" },
  dismissed: { label: "Dismissed", cls: "bg-[#f5f5f4] text-[#6b7280] border border-[#d1d5db]" },

  // Shared fallback for "pending"
  pending:   { label: "Pending", cls: "bg-[#f5f5f4] text-[#6b7280] border border-[#d1d5db]" },

  // failed — shared by Job + Payment
  failed:    { label: "Failed", cls: "bg-[#fdf0ef] text-risk border border-risk/30" },
};

export function StatusBadge({ status, className }) {
  const cfg = STATUS_MAP[status] ?? { label: status ?? "Unknown", cls: STATUS_MAP.pending.cls };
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
