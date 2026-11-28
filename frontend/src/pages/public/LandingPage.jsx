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
import { clsx } from "clsx";
import { api } from "../../lib/api";
import { Logo } from "../../components/Logo";
import { Badge, Button, Card, Section, Skeleton } from "../../components/ui";
import { CategoryBadge, LockedOverlay } from "../../components/domain";
import { FeatherFan } from "../../components/domain/FeatherFan";
import { FeatherDivider } from "../../components/domain/FeatherDivider";

const RUBRIC = [
  { label: "Traction", weight: 20, segCls: "bg-navy text-white", swatchCls: "bg-navy" },
  { label: "Team", weight: 15, segCls: "bg-surface text-navy", swatchCls: "bg-surface border border-navy/40" },
  { label: "Market", weight: 15, segCls: "bg-premium text-ink", swatchCls: "bg-premium border border-ink/40" },
  { label: "Funding history", weight: 15, segCls: "bg-accent text-ink", swatchCls: "bg-accent border border-ink/40" },
  { label: "Future planning", weight: 15, segCls: "bg-ink text-white", swatchCls: "bg-ink" },
  { label: "Product", weight: 10, segCls: "bg-success-text text-white", swatchCls: "bg-success-text" },
  { label: "Ask realism", weight: 10, segCls: "bg-primary text-white", swatchCls: "bg-primary" },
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

const HOW_IT_WORKS = {
  founder: [
    {
      step: "1",
      title: "Build your startup profile",
      body: "Complete 19 required weighted fields across traction, team, market, shareholding, and roadmap (plus an optional pitch video for +4%).",
    },
    {
      step: "2",
      title: "Receive AI rubric evaluation",
      body: "Submit for automated 100-point scoring across seven criteria, categorizing your startup as Normal or Premium before going live.",
    },
    {
      step: "3",
      title: "Accept or decline interest",
      body: "Review incoming investor requests and reveal direct contact details only when you explicitly accept a connection.",
    },
  ],
  investor: [
    {
      step: "1",
      title: "Verify your organisation",
      body: "Submit your organisation profile and verification proof for manual administrator approval before accessing the directory.",
    },
    {
      step: "2",
      title: "Discover evaluated startups",
      body: "Filter live startups by sector, stage, and ask. Normal startups are free to inspect; Premium requires an active subscription.",
    },
    {
      step: "3",
      title: "Express interest and connect",
      body: "Send a structured introduction note. Founder contact details unlock only after the founder accepts your request.",
    },
  ],
};

const CONSENT_STEPS = [
  {
    id: 0,
    label: "1. Express interest",
    status: "Not sent",
    note: "Investor prepares an introduction note. Emails and phone numbers are stripped automatically.",
  },
  {
    id: 1,
    label: "2. Pending founder review",
    status: "Pending",
    note: "Founder inspects the investor's organisation profile and message. Direct contact stays hidden.",
  },
  {
    id: 2,
    label: "3. Founder accepts",
    status: "Accepted",
    note: "Both parties have consented. Founder name, email, and phone are revealed.",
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
    a: "Once a founder completes the 19 required weighted fields (and optional pitch video) and submits, the AI evaluation pipeline scores seven rubric criteria—Traction (20%), Team (15%), Market (15%), Funding history (15%), Future planning (15%), Product (10%), and Ask realism (10%)—and generates written reasons, strengths, risks, and tips.",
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
  const [howTab, setHowTab] = useState("founder");
  const [consentStep, setConsentStep] = useState(0);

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

  const plans = plansQuery.data ?? [];
  const showPricing = plansQuery.isPending || plans.length > 0;
  const activeConsent = CONSENT_STEPS[consentStep];
  const isContactRevealed = consentStep === 2;

  return (
    <main className="bg-surface text-text">
      {/* 1. Hero (navy) */}
      <Section
        tone="navy"
        className="hero-dot-bg"
        innerClassName="pt-10 pb-12 sm:pt-14 sm:pb-14"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="md:col-span-6">
            <p className="text-sm font-medium text-ai-bg">
              fledge (verb): to grow the feathers needed to fly
            </p>
            <h1 className="mt-3 text-[clamp(2.5rem,4.5vw,3.75rem)] font-bold tracking-[-0.02em] leading-[1.05] text-white">
              Structured startup evaluation and consent-first investor discovery
            </h1>
            <p className="mt-5 text-base sm:text-lg text-navy-muted leading-relaxed max-w-xl">
              Founders submit verified profiles scored against a transparent 7-criteria
              rubric. Approved investors discover Normal startups free or unlock Premium
              opportunities, with contact details revealed only on mutual acceptance.
            </p>
            <div className="mt-8 flex flex-col sm:flex-row gap-3 sm:gap-4">
              <Link
                to="/signup"
                state={{ role: "founder" }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-md bg-cta text-ink border border-ink text-sm font-semibold hover:bg-premium transition-colors"
              >
                Apply as a Founder
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                to="/signup"
                state={{ role: "investor" }}
                className="inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-3 rounded-md border border-white/20 text-white text-sm font-medium hover:bg-white/10 transition-colors focus-visible:outline-white"
              >
                Join as an Investor
              </Link>
            </div>
          </div>

          <div className="md:col-span-6">
            <FeatherFan tone="dark" />
          </div>
        </div>
      </Section>

      {/* 2. 3 Trust cards inside the dark zone (navy-dark) */}
      <Section tone="navy-dark" innerClassName="py-10 sm:py-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {TRUST_FACTS.map((fact) => {
            const Icon = fact.icon;
            return (
              <div
                key={fact.title}
                className="rounded-xl border border-white/20 bg-navy p-5 flex flex-col gap-3 card-hover-lift"
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-navy-dark text-premium">
                  <Icon size={18} aria-hidden="true" />
                </div>
                <h2 className="text-base font-semibold text-white">{fact.title}</h2>
                <p className="text-sm text-navy-muted leading-relaxed">{fact.body}</p>
              </div>
            );
          })}
        </div>
      </Section>

      {/* 3. How it works (primary-tint band) */}
      <FeatherDivider variant="sweep" from="navy-dark" to="primary-tint" />
      <Section tone="primary-tint" innerClassName="pt-12 pb-14 sm:pt-14 sm:pb-16">
        <div className="scroll-reveal">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-text">
                How it works
              </h2>
              <p className="mt-1 text-sm text-text-muted">
                Clear steps from profile creation to mutual connection
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Choose role workflow"
              className="inline-flex rounded-lg border border-border bg-surface-muted p-1 w-fit"
            >
              {[
                { id: "founder", label: "For Founders" },
                { id: "investor", label: "For Investors" },
              ].map((tab) => {
                const active = howTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setHowTab(tab.id)}
                    className={clsx(
                      "min-h-[40px] px-4 py-1.5 rounded-md text-sm font-medium transition-colors",
                      active
                        ? "bg-primary text-white"
                        : "text-text hover:text-primary"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <ol className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-5">
            {HOW_IT_WORKS[howTab].map((item) => (
              <li key={item.step}>
                <Card className="p-5 h-full flex flex-col gap-3 card-hover-lift">
                  <span
                    aria-hidden="true"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-primary-tint text-xs font-semibold text-primary tabular-nums"
                  >
                    {item.step}
                  </span>
                  <h3 className="text-base font-semibold text-text">{item.title}</h3>
                  <p className="text-sm text-text-muted leading-relaxed">{item.body}</p>
                </Card>
              </li>
            ))}
          </ol>
        </div>
      </Section>

      {/* 4. AI Rubric (ai band) */}
      <FeatherDivider variant="sweep" from="primary-tint" to="ai" flip />
      <Section tone="ai" innerClassName="py-12 sm:py-16">
        <div className="scroll-reveal">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-navy">
                100-point AI evaluation rubric
              </h2>
              <p className="mt-1 text-sm text-navy/85">
                Every submitted startup is scored across seven weighted criteria with written reasons
              </p>
            </div>
            <span className="text-xs font-semibold text-navy tabular-nums">
              Total: 100%
            </span>
          </div>

          <div className="mt-6 rounded-xl border border-navy/25 bg-surface p-5 flex flex-col gap-4">
            <div
              className="flex h-9 w-full overflow-hidden rounded-lg border border-navy/25 bg-surface-muted"
              role="img"
              aria-label="Rubric weights: Traction 20%, Team 15%, Market 15%, Funding history 15%, Future planning 15%, Product 10%, Ask realism 10%"
            >
              {RUBRIC.map((item) => (
                <div
                  key={item.label}
                  style={{ width: `${item.weight}%` }}
                  className={clsx(
                    "h-full flex items-center justify-center text-xs font-semibold tabular-nums border-r border-navy/20 last:border-r-0",
                    item.segCls
                  )}
                  title={`${item.label}: ${item.weight}%`}
                >
                  {item.weight}%
                </div>
              ))}
            </div>

            <ul className="flex flex-wrap gap-x-6 gap-y-2.5 text-xs text-navy">
              {RUBRIC.map((item) => (
                <li key={item.label} className="flex items-center gap-2">
                  <span
                    className={clsx("h-2.5 w-2.5 rounded-sm shrink-0", item.swatchCls)}
                    aria-hidden="true"
                  />
                  <span className="font-medium">{item.label}</span>
                  <span className="tabular-nums opacity-80">{item.weight}%</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Section>

      {/* 5. Consent flow (cream band) */}
      <FeatherDivider variant="sweep" from="ai" to="cream" />
      <Section tone="cream" innerClassName="py-12 sm:py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center scroll-reveal">
          <div className="lg:col-span-6">
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-ink">
                Consent-first contact flow
              </h2>
              <Badge>Example</Badge>
            </div>
            <p className="mt-2 text-sm text-ink/85 max-w-xl">
              Step through how an interest request progresses before any contact information is shared.
            </p>

            <div className="mt-6 flex flex-col gap-2.5" role="group" aria-label="Consent flow steps">
              {CONSENT_STEPS.map((s, idx) => {
                const active = consentStep === idx;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setConsentStep(idx)}
                    className={clsx(
                      "w-full text-left rounded-xl border p-4 transition-colors",
                      active
                        ? "border-ink bg-surface text-ink"
                        : "border-ink/20 bg-surface/60 text-ink hover:bg-surface"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{s.label}</span>
                      <span className="text-xs font-medium px-2 py-0.5 rounded-full border border-ink/25">
                        {s.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-text-muted leading-relaxed">
                      {s.note}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-6">
            <Card variant="premium" className="p-5 flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2 border-b border-border-soft pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-ink">
                      Kaveri ColdChain
                    </span>
                    <Badge>Example</Badge>
                  </div>
                  <p className="text-xs text-text-muted mt-0.5">
                    Founder contact card · {activeConsent.status}
                  </p>
                </div>
                <span
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border",
                    isContactRevealed
                      ? "bg-success-tint text-success-text border-success-text/30"
                      : "bg-surface-muted text-text-muted border-border"
                  )}
                >
                  {isContactRevealed ? (
                    <Unlock size={12} aria-hidden="true" />
                  ) : (
                    <Lock size={12} aria-hidden="true" />
                  )}
                  {isContactRevealed ? "Contact revealed" : "Hidden"}
                </span>
              </div>

              <div
                aria-live="polite"
                className={clsx(
                  "rounded-lg border p-4 transition-[filter,opacity] duration-200",
                  isContactRevealed
                    ? "border-success-text/30 bg-success-tint text-text"
                    : "border-border bg-surface-muted text-text-muted select-none blur-[4px]"
                )}
              >
                <p className="text-sm font-semibold text-text">
                  Ananya Rao · Co-founder
                </p>
                <div className="mt-2 flex flex-col gap-1.5 text-xs">
                  <span className="inline-flex items-center gap-1.5">
                    <Mail size={13} aria-hidden="true" />
                    ananya@kaveri-demo.example
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Phone size={13} aria-hidden="true" />
                    +91 98000 00000
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-text-muted">
                  {isContactRevealed
                    ? "Both parties accepted. Contact unlocked."
                    : "Advance the step to preview contact reveal."}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant={isContactRevealed ? "secondary" : "primary"}
                  onClick={() => setConsentStep((s) => (s + 1) % CONSENT_STEPS.length)}
                >
                  {consentStep === 0
                    ? "Express interest"
                    : consentStep === 1
                    ? "Accept as Founder"
                    : "Reset demo"}
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </Section>

      {/* 6. Normal vs Premium (premium band, --ink) */}
      <FeatherDivider variant="sweep" from="cream" to="premium" flip />
      <Section tone="premium" innerClassName="py-12 sm:py-16">
        <div className="scroll-reveal">
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white">
            Normal vs. Premium startups
          </h2>
          <p className="mt-2 text-sm text-premium-tint max-w-2xl">
            Every live startup is categorized by its AI evaluation score against the platform threshold.
          </p>

          <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
            <Card className="p-5 flex flex-col justify-between gap-4 card-hover-lift">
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

            <Card
              variant="premium"
              className="p-5 bg-premium-tint flex flex-col justify-between gap-4 card-hover-lift"
            >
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

            <LockedOverlay
              locked
              askRange="10_lakh_to_1_crore"
              tagline="Sample Premium Startup"
              sector="CleanTech"
              stage="Revenue"
              onUpgrade={() => navigate("/signup", { state: { role: "investor" } })}
              className="h-full"
            >
              <Card
                variant="premium"
                className="p-5 h-full flex flex-col justify-between gap-4 min-h-[210px]"
              >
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
      </Section>

      {/* 7. Pricing (white band, real /plans data) */}
      {showPricing ? (
        <>
          <FeatherDivider variant="sweep" from="premium" to="white" />
          <Section tone="white" id="plans" innerClassName="py-12 sm:py-16">
          <div className="scroll-reveal">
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
                      className="p-6 flex flex-col justify-between gap-6 card-hover-lift"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h3
                            className={
                              isAnnual
                                ? "text-base font-semibold text-ink"
                                : "text-base font-semibold text-text"
                            }
                          >
                            {PLAN_LABELS[p.plan] ?? p.plan}
                          </h3>
                          {isAnnual && <CategoryBadge category="premium" />}
                        </div>
                        <p
                          className={
                            isAnnual
                              ? "mt-3 text-3xl font-semibold text-ink tabular-nums"
                              : "mt-3 text-3xl font-semibold text-text tabular-nums"
                          }
                        >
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
        </Section>
        <FeatherDivider variant="sweep" from="white" to="muted" flip />
        </>
      ) : (
        <FeatherDivider variant="sweep" from="premium" to="muted" flip />
      )}

      {/* 8. FAQ (--surface-muted) */}
      <Section tone="muted" innerClassName="py-12 sm:py-16">
        <div className="scroll-reveal">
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
      </Section>

      {/* 9. Final CTA band (--cta, --ink text, --ink button) */}
      <FeatherDivider variant="sweep" from="muted" to="cta" />
      <Section tone="cta" innerClassName="py-12 sm:py-14">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="max-w-xl">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
              Ready to evaluate or discover?
            </h2>
            <p className="mt-1.5 text-sm text-ink/85">
              Build a complete founder profile at no cost, or verify your investor organisation to browse live startups.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 shrink-0">
            <Link
              to="/signup"
              state={{ role: "founder" }}
              className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-md bg-ink text-white text-sm font-medium hover:opacity-90 transition-opacity"
            >
              Apply as a Founder
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <Link
              to="/signup"
              state={{ role: "investor" }}
              className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5 rounded-md border border-ink bg-transparent text-ink text-sm font-medium hover:bg-ink/10 transition-colors"
            >
              Join as an Investor
            </Link>
          </div>
        </div>
      </Section>

      {/* 10. Footer on navy */}
      <FeatherDivider variant="sweep" from="cta" to="navy" flip />
      <Section
        as="footer"
        tone="navy"
        innerClassName="py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
      >
        <Link to="/" className="inline-flex items-center min-h-[44px] rounded-md focus-visible:outline-white">
          <Logo size={32} reversed />
        </Link>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-6">
          <Link
            to="/login"
            className="inline-flex items-center min-h-[44px] text-sm text-navy-muted hover:text-white focus-visible:outline-white"
          >
            Login
          </Link>
          <Link
            to="/signup"
            className="inline-flex items-center min-h-[44px] text-sm text-navy-muted hover:text-white focus-visible:outline-white"
          >
            Signup
          </Link>
          <a
            href="#plans"
            className="inline-flex items-center min-h-[44px] text-sm text-navy-muted hover:text-white focus-visible:outline-white"
          >
            Plans
          </a>
        </nav>
      </Section>
    </main>
  );
}
