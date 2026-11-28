import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ShieldCheck, Check, ArrowRight, Lock } from "lucide-react";
import { api } from "../../lib/api";
import { Card, Skeleton } from "../../components/ui";
import { CategoryBadge, LockedOverlay } from "../../components/domain";

const RUBRIC = [
  { label: "Traction", weight: 20 },
  { label: "Team", weight: 15 },
  { label: "Market", weight: 15 },
  { label: "Funding history", weight: 15 },
  { label: "Future planning", weight: 15 },
  { label: "Product", weight: 10 },
  { label: "Ask realism", weight: 10 },
];

const FOUNDER_STEPS = [
  {
    step: "1",
    title: "Complete your startup profile",
    body: "Fill in 20 weighted fields covering traction, team, market, shareholding, and roadmap until completion reaches 100%.",
  },
  {
    step: "2",
    title: "Submit for AI evaluation",
    body: "Your submission is scored across 7 criteria and classified as Normal or Premium before going live to approved investors.",
  },
  {
    step: "3",
    title: "Accept or decline interest",
    body: "Review incoming investor requests without exposing contact details until you explicitly accept a connection.",
  },
];

const INVESTOR_STEPS = [
  {
    step: "1",
    title: "Verify your organisation",
    body: "Submit your organisation profile and verification proof for manual admin approval before accessing the directory.",
  },
  {
    step: "2",
    title: "Discover evaluated startups",
    body: "Filter live startups by sector, stage, and ask. Normal startups are free to inspect; Premium requires a subscription.",
  },
  {
    step: "3",
    title: "Express interest and connect",
    body: "Send a structured interest request. Founder contact details unlock only after the founder accepts.",
  },
];

const ASK_LABELS = {
  under_10_lakh: "< ₹10 L",
  "10_lakh_to_1_crore": "₹10 L – ₹1 Cr",
  "1_crore_and_above": "> ₹1 Cr",
};

const STAGE_LABELS = {
  idea: "Idea",
  mvp: "MVP",
  revenue: "Revenue",
};

const PLAN_LABELS = {
  free: "Free",
  monthly: "Monthly",
  annual: "Annual",
};

function formatInrPaise(paise) {
  if (!paise) return "Free";
  const rupees = paise / 100;
  return `₹${rupees.toLocaleString("en-IN")}`;
}

export default function LandingPage() {
  const navigate = useNavigate();
  const [hydrated, setHydrated] = useState(false);

  // Defer public data fetches until after first paint
  useEffect(() => {
    setHydrated(true);
  }, []);

  const plansQuery = useQuery({
    queryKey: ["public", "plans"],
    queryFn: async () => {
      const res = await api.get("/plans");
      if (res.error) return [];
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: hydrated,
    staleTime: 60_000,
  });

  const previewQuery = useQuery({
    queryKey: ["public", "startups-preview"],
    queryFn: async () => {
      const res = await api.get("/startups/preview");
      if (res.error) return [];
      return Array.isArray(res.data) ? res.data : [];
    },
    enabled: hydrated,
    staleTime: 60_000,
  });

  const plans = plansQuery.data ?? [];
  const previews = previewQuery.data ?? [];
  const showPricing = plansQuery.isPending || plans.length > 0;
  const showTeaser = previewQuery.isPending || previews.length > 0;

  return (
    <main className="bg-surface text-text">
      {/* Hero */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-14 sm:py-20">
          <div className="max-w-3xl">
            <p className="text-xs font-semibold tracking-widest uppercase text-primary">
              FLEDGE
            </p>
            <h1 className="mt-3 text-3xl sm:text-5xl font-semibold tracking-tight text-text leading-[1.12]">
              Structured startup evaluation and consent-first investor discovery.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-[#4a5c64] leading-relaxed max-w-2xl">
              Founders submit complete, verified profiles scored against a transparent
              7-criteria rubric. Approved investors discover Normal startups free or
              unlock Premium opportunities, with contact details revealed only on mutual
              acceptance.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 sm:gap-4">
              <Link
                to="/signup"
                state={{ role: "founder" }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-md bg-primary text-white text-sm font-medium hover:bg-[#004d78] transition-colors"
              >
                Apply as a Founder
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to="/signup"
                state={{ role: "investor" }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-md border border-border bg-surface text-text text-sm font-medium hover:bg-[#f5f7f7] transition-colors"
              >
                Join as an Investor
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
            How it works
          </h2>
          <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-8">
            <Card className="p-6">
              <h3 className="text-base font-semibold text-primary">For Founders</h3>
              <ol className="mt-5 flex flex-col gap-5">
                {FOUNDER_STEPS.map((item) => (
                  <li key={item.step} className="flex gap-3.5">
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border text-xs font-semibold text-text tabular-nums"
                    >
                      {item.step}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-text">{item.title}</p>
                      <p className="mt-1 text-sm text-[#4a5c64] leading-relaxed">
                        {item.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>

            <Card className="p-6">
              <h3 className="text-base font-semibold text-primary">For Investors</h3>
              <ol className="mt-5 flex flex-col gap-5">
                {INVESTOR_STEPS.map((item) => (
                  <li key={item.step} className="flex gap-3.5">
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border text-xs font-semibold text-text tabular-nums"
                    >
                      {item.step}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-text">{item.title}</p>
                      <p className="mt-1 text-sm text-[#4a5c64] leading-relaxed">
                        {item.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </Card>
          </div>
        </div>
      </section>

      {/* AI Evaluation Explainer */}
      <section className="border-b border-border bg-[#f8faf9]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5">
              <span className="inline-flex items-center rounded-full bg-ai-bg px-2.5 py-0.5 text-xs font-medium text-[#005f6b]">
                AI Evaluation Rubric
              </span>
              <h2 className="mt-3 text-xl sm:text-2xl font-semibold tracking-tight text-text">
                Weighted 100-point scoring and Normal vs. Premium tiers
              </h2>
              <p className="mt-3 text-sm text-[#4a5c64] leading-relaxed">
                Every submitted startup is evaluated against seven weighted criteria.
                Profiles missing required evidence or below completeness thresholds
                are returned as Needs Work before reaching investors.
              </p>

              <div className="mt-6 flex flex-col gap-3">
                <Card className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <CategoryBadge category="normal" />
                    <span className="text-xs font-medium text-[#4a5c64]">
                      Open to all approved investors
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#4a5c64]">
                    Live startups below the Premium score threshold are visible in full
                    to every verified investor account.
                  </p>
                </Card>

                <Card variant="premium" className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <CategoryBadge category="premium" />
                    <span className="text-xs font-medium text-[#4a5c64]">
                      Subscription required
                    </span>
                  </div>
                  <p className="mt-2 text-sm text-[#4a5c64]">
                    Startups meeting the platform&apos;s Premium score threshold show
                    anonymized sector, stage, and ask-range signals until unlocked by
                    an active subscription.
                  </p>
                </Card>
              </div>
            </div>

            <div className="lg:col-span-7">
              <Card className="p-6">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <h3 className="text-sm font-semibold text-text">
                    Evaluation Criteria Weights
                  </h3>
                  <span className="text-xs font-medium text-[#4a5c64] tabular-nums">
                    Total: 100%
                  </span>
                </div>
                <ul className="mt-4 flex flex-col gap-3.5">
                  {RUBRIC.map((item) => (
                    <li key={item.label}>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-text">{item.label}</span>
                        <span className="font-semibold text-text tabular-nums">
                          {item.weight}%
                        </span>
                      </div>
                      <div
                        className="mt-1.5 h-2 w-full rounded-full bg-[#edf0ef]"
                        aria-hidden="true"
                      >
                        <div
                          className="h-full rounded-full bg-ai"
                          style={{ width: `${item.weight * 4}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* Verified-Investor Trust Note */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-12">
          <div className="rounded-xl border border-border bg-premium-bg px-6 py-6 text-white flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white/10 text-premium">
              <ShieldCheck size={22} aria-hidden="true" />
            </div>
            <div className="flex-1">
              <h2 className="text-base font-semibold text-white">
                Verified-investor access &amp; protected founder contact
              </h2>
              <p className="mt-1 text-sm text-white/80 leading-relaxed">
                Investor accounts require manual admin review of organisation details
                and verification proof before browsing. Interest messages strip
                email addresses and phone numbers automatically, and founder contact
                details are disclosed only after an interest is accepted.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Teaser Strip */}
      {showTeaser && (
        <section className="border-b border-border">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
                  Live Startup Previews
                </h2>
                <p className="mt-1 text-sm text-[#4a5c64]">
                  Anonymized signals from active profiles on the platform.
                </p>
              </div>
              <Link
                to="/signup"
                state={{ role: "investor" }}
                className="inline-flex items-center min-h-[44px] text-sm font-medium text-primary hover:underline"
              >
                Verify to browse directory
              </Link>
            </div>

            {previewQuery.isPending ? (
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {[0, 1, 2].map((i) => (
                  <Card key={i} className="p-5 flex flex-col gap-3">
                    <Skeleton className="h-5 w-20" />
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </Card>
                ))}
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {previews.map((item, idx) => {
                  const askLabel = ASK_LABELS[item.ask_range] ?? item.ask_range;
                  const stageLabel = STAGE_LABELS[item.stage] ?? item.stage;
                  const cardBody = (
                    <Card
                      variant={item.category === "premium" ? "premium" : "default"}
                      className="p-5 flex flex-col justify-between gap-4 min-h-[180px]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <CategoryBadge category={item.category} />
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-[#4a5c64]">
                          <Lock size={12} aria-hidden="true" />
                          Anonymized
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-text">
                          {item.tagline || "Startup seeking investment"}
                        </p>
                        <p className="mt-1.5 text-xs text-[#4a5c64]">
                          {[item.sector, stageLabel, askLabel].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                    </Card>
                  );

                  if (item.category === "premium") {
                    return (
                      <LockedOverlay
                        key={idx}
                        locked={Boolean(item.locked)}
                        askRange={item.ask_range}
                        tagline={item.tagline}
                        sector={item.sector}
                        stage={stageLabel}
                        onUpgrade={() =>
                          navigate("/signup", { state: { role: "investor" } })
                        }
                      >
                        {cardBody}
                      </LockedOverlay>
                    );
                  }

                  return <div key={idx}>{cardBody}</div>;
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Pricing */}
      {showPricing && (
        <section>
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
              Investor Plans
            </h2>
            <p className="mt-1 text-sm text-[#4a5c64]">
              Founders join and submit profiles at no cost.
            </p>

            {plansQuery.isPending ? (
              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
                {[0, 1, 2].map((i) => (
                  <Card key={i} className="p-6 flex flex-col gap-4">
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-8 w-32" />
                    <Skeleton className="h-4 w-full" />
                    <Skeleton className="h-4 w-2/3" />
                  </Card>
                ))}
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
                {plans.map((p) => {
                  const isPaid = p.amount > 0;
                  return (
                    <Card
                      key={p.plan}
                      variant={p.plan === "annual" ? "premium" : "default"}
                      className="p-6 flex flex-col justify-between gap-6"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-base font-semibold text-text">
                            {PLAN_LABELS[p.plan] ?? p.plan}
                          </h3>
                          {p.plan === "annual" && <CategoryBadge category="premium" />}
                        </div>
                        <p className="mt-3 text-3xl font-semibold text-text tabular-nums">
                          {formatInrPaise(p.amount)}
                          {isPaid && (
                            <span className="text-sm font-normal text-[#4a5c64]">
                              {p.plan === "monthly" ? " / month" : " / year"}
                            </span>
                          )}
                        </p>
                        {Array.isArray(p.features) && p.features.length > 0 && (
                          <ul className="mt-5 flex flex-col gap-2.5">
                            {p.features.map((feat) => (
                              <li
                                key={feat}
                                className="flex items-start gap-2 text-sm text-text"
                              >
                                <Check
                                  size={16}
                                  className="mt-0.5 shrink-0 text-success"
                                  aria-hidden="true"
                                />
                                <span>{feat}</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                      <Link
                        to="/signup"
                        state={{ role: "investor" }}
                        className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-md border border-border text-sm font-medium text-text hover:bg-[#f5f7f7] transition-colors"
                      >
                        Get started as Investor
                      </Link>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}
    </main>
  );
}
