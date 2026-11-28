# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Three distinct roles:

- **Founders** — startup operators building investment-ready profiles; complete a structured profile, submit for AI evaluation, respond to investor interest, and manage connections.
- **Investors** — VC firms, angel investors, corporates, government funds, and others browsing a curated startup directory; express interest, build connections, and unlock Premium startups via subscription.
- **Admin** — internal Fledge operators verifying investors, moderating startups, overriding AI categories, managing platform settings.

Usage context: desktop-primary (data-heavy forms, tables, dashboards); investors may browse on mobile.

## Product Purpose

Fledge is a closed investor–founder matchmaking platform for the Indian market. It filters startups through an AI evaluation pipeline, categorises them as Normal (free) or Premium (subscription-gated), and reveals founder contact details only after both parties consent (interest accepted). Success for a founder is a live profile that attracts accepted interests; success for an investor is a matched connection with a Premium startup.

## Positioning

AI-scored startup evaluation with a consent-first contact model: investors see signal (score, category, strengths/risks) before paying for access, and founders never expose contact details to anyone who has not accepted their acceptance.

## Operating Context

- Founders fill in 20 weighted profile fields before submitting; the backend enforces 100% completion.
- AI pipeline runs asynchronously; frontend must poll for status transitions (draft → under_review → live | needs_improvement).
- Investors must be admin-approved before browsing; Premium subscription unlocks otherwise-blurred startup cards.
- All monetary values are integer INR paise (100 paise = ₹1). Payments via Razorpay (or mock in dev).
- No real-time (no WebSockets); poll unread-count and dashboard for status changes.

## Capabilities and Constraints

- Roles: `founder`, `investor`, `admin`.
- Profile statuses: `draft | under_review | live | needs_improvement`.
- Startup categories: `normal | premium`.
- Investor verification: `pending | approved | rejected`.
- Interest statuses: `pending | accepted | declined`.
- Subscription plans: `monthly | annual`; statuses: `pending | active | expired | cancelled`.
- Payment statuses: `pending | paid | failed`.
- AI job statuses: `queued | running | done | failed`.
- File kinds: `logo | deck | financials | verification | video`.
- Palette **locked** — 11 CSS vars defined in AGENTS.md; no additional colors permitted.
- No UI kit, animation library, or chart library.
- JavaScript only (no TypeScript).

## Brand Commitments

- Name: **Fledge**.
- Tone: restrained fintech trust for an investor/government audience. No overdrive, delight, shaders, or stock photos. Minimal motion.
- Palette locked (see Capabilities).

## Evidence on Hand

- Backend API fully implemented (83+ endpoints, see `FRONTEND_CONTRACT.md`).
- AI module integrated (`ai-module/`).
- No existing frontend code or brand assets (no logo file, no illustrations).

## Product Principles

1. **Signal over noise** — surface AI score and category clearly; hide nothing that earns trust, blur everything behind a subscription wall.
2. **Consent at every step** — contact details appear only when both parties have agreed; every status transition is explicit.
3. **Precision over warmth** — the interface is a tool for investment decisions, not a consumer app; data clarity beats visual delight.
4. **Completion enforced** — the backend rejects incomplete profiles; the UI reflects completion state faithfully at every step.
5. **Polling as the contract** — no WebSockets; the UI acknowledges async operations and polls gracefully.

## Accessibility & Inclusion

WCAG 2.1 AA minimum: 4.5:1 body contrast, 3:1 large text, visible focus rings, 44 px minimum touch targets, keyboard-operable modals.
