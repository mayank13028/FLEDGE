import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Check,
  ChevronDown,
  FileText,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Unlock,
} from "lucide-react";
import { api } from "../../lib/api";
import { Logo } from "../../components/Logo";
import { Badge, Card, Skeleton } from "../../components/ui";
import { CategoryBadge, LockedOverlay } from "../../components/domain";

const RUBRIC = [
  { label: "Traction", weight: 20, segCls: "bg-primary text-white", swatchCls: "bg-primary" },
  { label: "Team", weight: 15, segCls: "bg-ai-bg text-ink", swatchCls: "bg-ai-bg border border-ink/40" },
  { label: "Market", weight: 15, segCls: "bg-accent text-ink", swatchCls: "bg-accent border border-ink/40" },
  { label: "Funding history", weight: 15, segCls: "bg-premium text-ink", swatchCls: "bg-premium border border-ink/40" },
  { label: "Future planning", weight: 15, segCls: "bg-ink text-white", swatchCls: "bg-ink" },
  { label: "Product", weight: 10, segCls: "bg-success-text text-white", swatchCls: "bg-success-text" },
  { label: "Ask realism", weight: 10, segCls: "bg-text-muted text-white", swatchCls: "bg-text-muted" },
];

const EXAMPLE_CRITERIA = [
  { name: "Traction", score: 8.2 },
  { name: "Team", score: 7.8 },
  { name: "Market", score: 8.0 },
  { name: "Funding history", score: 6.5 },
  { name: "Future planning", score: 7.5 },
  { name: "Product", score: 8.4 },
  { name: "Ask realism", score: 7.4 },
];

const TRUST_FACTS = [
  {
    icon: ShieldCheck,
    title: "Admin-verified investors",
    body: "Every investor account submits organisation details and verification proof for manual administrator approval before browsing startups.",
  },
  {
    icon: Lock,
    title: "Hidden contact details",
    body: "Interest messages strip email addresses and phone numbers automatically. Founder contact details unlock only when the founder accepts.",
  },
  {
    icon: FileText,
    title: "Written scoring reasons",
    body: "Each AI evaluation scores seven weighted criteria and pairs every score with written reasoning, strengths, risks, and improvement tips.",
  },
];

const CONSENT_STEPS = [
  {
    step: "1",
    title: "Investor expresses interest",
    body: "An approved investor reviews the evaluated startup profile and sends a structured introduction note.",
  },
  {
    step: "2",
    title: "Founder accepts",
    body: "The founder reviews the investor's organisation and message, then chooses to accept or decline.",
  },
  {
    step: "3",
    title: "Contact revealed",
    body: "Only after explicit founder acceptance do name, email, and phone details become visible to both sides.",
  },
];

const FAQS = [
  {
    q: "What is Premium?",
    a: "Startups whose AI evaluation score meets or exceeds the platform's configurable Premium threshold are classified as Premium. Non-subscribed investors see anonymized sector, stage, and ask-range signals behind a lock until they activate a monthly or annual subscription.",
  },
  {
    q: "How does consent work?",
    a: "Founders and investors never see each other's direct contact details during discovery. An investor sends an interest request (which strips emails and phone numbers), and contact details are revealed only if the founder accepts the request.",
  },
  {
    q: "How are scores made?",
    a: "Once a founder completes all 20 weighted profile fields to 100% and submits, the AI evaluation pipeline scores seven rubric criteria—Traction (20%), Team (15%), Market (15%), Funding history (15%), Future planning (15%), Product (10%), and Ask realism (10%)—and generates written reasons, strengths, risks, and tips.",
  },
  {
    q: "Can admins override the AI category?",
    a: "Yes. Platform administrators can inspect any startup's profile and AI evaluation history, override its category between Normal and Premium with a required reason, or trigger a re-evaluation.",
  },
  {
    q: "How do investors get verified?",
    a: "After signing up and verifying their email, investors submit their organisation profile and supporting verification document. An administrator reviews the proof and marks the account approved or rejected before discovery unlocks.",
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
      {/* 1. Hero */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-center">
            <div className="md:col-span-6 lg:col-span-6">
              <p className="text-sm font-medium text-primary">
                fledge (verb): to grow the feathers needed to fly
              </p>
              <h1 className="mt-3 text-3xl sm:text-5xl font-semibold tracking-tight text-text leading-[1.12]">
                Structured startup evaluation and consent-first investor discovery
              </h1>
              <p className="mt-5 text-base sm:text-lg text-text-muted leading-relaxed max-w-xl">
                Founders submit complete, verified profiles scored against a transparent
                7-criteria rubric. Approved investors discover Normal startups free or
                unlock Premium opportunities, with contact details revealed only on mutual
                acceptance.
              </p>
              <div className="mt-8 flex flex-col sm:flex-row gap-3 sm:gap-4">
                <Link
                  to="/signup"
                  state={{ role: "founder" }}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary-dark transition-colors"
                >
                  Apply as a Founder
                  <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link
                  to="/signup"
                  state={{ role: "investor" }}
                  className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-md border border-primary bg-surface text-primary text-sm font-medium hover:bg-primary-tint transition-colors"
                >
                  Join as an Investor
                </Link>
              </div>
            </div>

            {/* Right side (md and up): Example evaluation card on flat tint panel */}
            <div className="hidden md:block md:col-span-6 lg:col-span-6">
              <div className="rounded-xl bg-primary-tint border border-border p-4 lg:p-5">
                <Card variant="premium" className="p-5 flex flex-col gap-4">
                  <div className="flex items-start justify-between gap-3 border-b border-border-soft pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-base font-semibold text-ink">
                          Kaveri ColdChain
                        </span>
                        <Badge>Example</Badge>
                      </div>
                      <p className="text-xs text-text-muted mt-0.5">
                        AgriTech · Revenue · Bengaluru
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <CategoryBadge category="premium" />
                      <span className="text-sm font-semibold text-ink tabular-nums">
                        77 / 100
                      </span>
                    </div>
                  </div>

                  <ul className="grid grid-cols-1 gap-2" aria-label="Example rubric criteria">
                    {EXAMPLE_CRITERIA.map((item) => {
                      const pct = Math.round((item.score / 10) * 100);
                      return (
                        <li key={item.name} className="flex items-center gap-3 text-xs">
                          <span className="w-28 shrink-0 text-text font-medium truncate">
                            {item.name}
                          </span>
                          <div className="flex-1 h-2 rounded-full bg-border-soft border border-border overflow-hidden">
                            <div
                              className="h-full bg-primary"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="w-10 text-right font-semibold text-ink tabular-nums">
                            {item.score.toFixed(1)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>

                  <div className="rounded-lg bg-ai-bg border border-ink/25 px-3.5 py-2.5 text-xs text-ink leading-relaxed">
                    <span className="font-semibold">AI evaluation summary: </span>
                    Strong unit economics across 14 rural cold-storage hubs with clear
                    use-of-funds milestones; working-capital cycle remains a watchpoint.
                  </div>
                </Card>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Three trust facts */}
      <section className="border-b border-border bg-surface-muted">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
            Built for verified diligence
          </h2>
          <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            {TRUST_FACTS.map((fact) => {
              const Icon = fact.icon;
              return (
                <Card key={fact.title} className="p-5 flex flex-col gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-primary-tint text-primary">
                    <Icon size={18} aria-hidden="true" />
                  </div>
                  <h3 className="text-base font-semibold text-text">{fact.title}</h3>
                  <p className="text-sm text-text-muted leading-relaxed">{fact.body}</p>
                </Card>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. Consent-first flow */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
                Consent-first contact model
              </h2>
              <p className="mt-2 text-sm text-text-muted max-w-xl">
                Founders control who receives their direct contact information at every stage.
              </p>
              <ol className="mt-6 flex flex-col gap-4">
                {CONSENT_STEPS.map((item) => (
                  <li key={item.step} className="flex gap-3.5">
                    <span
                      aria-hidden="true"
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-surface-muted text-xs font-semibold text-text tabular-nums"
                    >
                      {item.step}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-text">{item.title}</p>
                      <p className="mt-0.5 text-sm text-text-muted leading-relaxed">
                        {item.body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            {/* Locked / Unlocked contact-card visual in CSS */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              <Card className="p-4 bg-surface-muted">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-border">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-muted">
                    <Lock size={14} aria-hidden="true" />
                    Before acceptance (Pending)
                  </span>
                  <span className="text-xs text-text-muted">Contact hidden</span>
                </div>
                <div className="mt-3 flex flex-col gap-2" aria-hidden="true">
                  <div className="h-3.5 w-36 rounded bg-border/50" />
                  <div className="h-3.5 w-48 rounded bg-border/40" />
                </div>
              </Card>

              <Card className="p-4 border-success-text/40 bg-success-tint">
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-success-text/20">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success-text">
                    <Unlock size={14} aria-hidden="true" />
                    After founder accepts
                  </span>
                  <span className="text-xs font-medium text-success-text">
                    Contact revealed
                  </span>
                </div>
                <div className="mt-3 flex flex-col gap-1.5 text-xs text-text">
                  <span className="font-semibold">Ananya Rao · Founder</span>
                  <span className="inline-flex items-center gap-1.5 text-text-muted">
                    <Mail size={13} className="text-success-text" aria-hidden="true" />
                    founder@startup.example
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-text-muted tabular-nums">
                    <Phone size={13} className="text-success-text" aria-hidden="true" />
                    +91 98XXX XXXXX
                  </span>
                </div>
              </Card>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Normal vs Premium */}
      <section className="border-b border-border bg-surface-muted">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
            Normal vs. Premium startups
          </h2>
          <p className="mt-2 text-sm text-text-muted max-w-2xl">
            Every live startup is categorized by its AI evaluation score against the platform threshold.
          </p>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            <Card className="p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <CategoryBadge category="normal" />
                  <span className="text-xs font-medium text-text-muted">
                    Free for verified investors
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-text">
                  Open directory access
                </h3>
                <p className="mt-1.5 text-sm text-text-muted leading-relaxed">
                  Live startups below the Premium score threshold are visible in full to every
                  admin-approved investor without a paid subscription.
                </p>
              </div>
              <p className="text-xs text-text-muted border-t border-border-soft pt-3">
                Includes full profile, attachments, and interest requests
              </p>
            </Card>

            <Card variant="premium" className="p-5 bg-premium-tint flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <CategoryBadge category="premium" />
                  <span className="text-xs font-medium text-ink">
                    Subscription required
                  </span>
                </div>
                <h3 className="mt-3 text-base font-semibold text-ink">
                  Top-scoring startups
                </h3>
                <p className="mt-1.5 text-sm text-ink leading-relaxed">
                  Startups meeting or exceeding the Premium threshold display anonymized sector,
                  stage, and ask-range signals until unlocked by an active subscription.
                </p>
              </div>
              <p className="text-xs text-ink border-t border-ink/15 pt-3">
                Full profile, deck, and financials unlock with Monthly or Annual plans
              </p>
            </Card>

            {/* Blurred sample Premium card using LockedOverlay */}
            <LockedOverlay
              locked
              askRange="10_lakh_to_1_crore"
              tagline="Sample Premium Startup"
              sector="CleanTech"
              stage="Revenue"
              onUpgrade={() => navigate("/signup", { state: { role: "investor" } })}
              className="h-full"
            >
              <Card variant="premium" className="p-5 h-full flex flex-col justify-between gap-4 min-h-[210px]">
                <div className="flex items-center justify-between gap-2">
                  <CategoryBadge category="premium" />
                  <span className="text-xs text-ink">Score 84 / 100</span>
                </div>
                <div>
                  <p className="text-base font-semibold text-ink">Sample Startup Name</p>
                  <p className="mt-1 text-xs text-text-muted">
                    CleanTech · Revenue · ₹10 L – ₹1 Cr
                  </p>
                </div>
                <div className="h-8 w-full rounded bg-border-soft" />
              </Card>
            </LockedOverlay>
          </div>
        </div>
      </section>

      {/* 5. Rubric weights as one stacked horizontal bar with labels */}
      <section className="border-b border-border bg-surface">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
                100-point evaluation rubric
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Default criterion weights used to compute each startup&apos;s total score
              </p>
            </div>
            <span className="text-xs font-semibold text-text tabular-nums">
              Total: 100%
            </span>
          </div>

          <Card className="mt-6 p-5 flex flex-col gap-4">
            <div
              className="flex h-8 w-full overflow-hidden rounded-lg border border-border bg-surface-muted"
              role="img"
              aria-label="Rubric weights: Traction 20%, Team 15%, Market 15%, Funding history 15%, Future planning 15%, Product 10%, Ask realism 10%"
            >
              {RUBRIC.map((item) => (
                <div
                  key={item.label}
                  style={{ width: `${item.weight}%` }}
                  className={`h-full flex items-center justify-center text-xs font-semibold tabular-nums border-r border-surface last:border-r-0 ${item.segCls}`}
                  title={`${item.label}: ${item.weight}%`}
                >
                  {item.weight}%
                </div>
              ))}
            </div>

            <ul className="flex flex-wrap gap-x-6 gap-y-2.5 text-xs text-text">
              {RUBRIC.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-sm shrink-0 ${item.swatchCls}`}
                    aria-hidden="true"
                  />
                  <span className="font-medium">{item.label}</span>
                  <span className="text-text-muted tabular-nums">{item.weight}%</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </section>

      {/* Live Startup Previews (if returned by API) */}
      {showTeaser && (
        <section className="border-b border-border bg-surface-muted">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
                  Live startup previews
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  Anonymized signals from active profiles on the platform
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
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-text-muted">
                          <Lock size={12} aria-hidden="true" />
                          Anonymized
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-text">
                          {item.tagline || "Startup seeking investment"}
                        </p>
                        <p className="mt-1.5 text-xs text-text-muted">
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

      {/* Investor Plans */}
      {showPricing && (
        <section id="plans" className="border-b border-border bg-surface">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
              Investor plans
            </h2>
            <p className="mt-1 text-sm text-text-muted">
              Founders join and submit profiles at no cost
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
                  const isAnnual = p.plan === "annual";
                  return (
                    <Card
                      key={p.plan}
                      variant={isAnnual ? "premium" : "default"}
                      className="p-6 flex flex-col justify-between gap-6"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3 className={isAnnual ? "text-base font-semibold text-ink" : "text-base font-semibold text-text"}>
                            {PLAN_LABELS[p.plan] ?? p.plan}
                          </h3>
                          {isAnnual && <CategoryBadge category="premium" />}
                        </div>
                        <p className={isAnnual ? "mt-3 text-3xl font-semibold text-ink tabular-nums" : "mt-3 text-3xl font-semibold text-text tabular-nums"}>
                          {formatInrPaise(p.amount)}
                          {isPaid && (
                            <span className="text-sm font-normal text-text-muted">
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
                                  className="mt-0.5 shrink-0 text-success-text"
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
                        className="inline-flex items-center justify-center min-h-[44px] px-4 py-2 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary-dark transition-colors"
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

      {/* 6. FAQ (<details>/<summary>, no JS) */}
      <section className="border-b border-border bg-surface-muted">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-16">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
            Frequently asked questions
          </h2>
          <div className="mt-6 flex flex-col gap-3 max-w-3xl">
            {FAQS.map((item) => (
              <details
                key={item.q}
                className="group rounded-xl border border-border bg-surface px-5 py-4"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-text min-h-[28px]">
                  <span>{item.q}</span>
                  <ChevronDown
                    size={16}
                    aria-hidden="true"
                    className="shrink-0 text-text-muted transition-transform group-open:rotate-180"
                  />
                </summary>
                <p className="mt-3 border-t border-border-soft pt-3 text-sm text-text-muted leading-relaxed">
                  {item.a}
                </p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Closing CTA band */}
      <section className="border-b border-border bg-primary-tint">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-12 sm:py-14 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
              Ready to evaluate or discover?
            </h2>
            <p className="mt-1.5 text-sm text-text-muted">
              Build a complete founder profile at no cost, or verify your investor organisation to browse live startups.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Link
              to="/signup"
              state={{ role: "founder" }}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-md bg-primary text-white text-sm font-medium hover:bg-primary-dark transition-colors"
            >
              Apply as a Founder
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              to="/signup"
              state={{ role: "investor" }}
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-md border border-primary bg-surface text-primary text-sm font-medium hover:bg-surface-muted transition-colors"
            >
              Join as an Investor
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-surface">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <Link to="/" className="inline-flex items-center min-h-[44px] rounded-md">
            <Logo size={24} />
          </Link>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-6">
            <Link
              to="/login"
              className="inline-flex items-center min-h-[44px] text-sm text-text-muted hover:text-primary"
            >
              Login
            </Link>
            <Link
              to="/signup"
              className="inline-flex items-center min-h-[44px] text-sm text-text-muted hover:text-primary"
            >
              Signup
            </Link>
            <a
              href="#plans"
              className="inline-flex items-center min-h-[44px] text-sm text-text-muted hover:text-primary"
            >
              Plans
            </a>
          </nav>
        </div>
      </footer>
    </main>
  );
}
