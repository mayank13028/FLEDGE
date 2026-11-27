import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { db } from "../src/lib/db.js";
import { env } from "../src/config/env.js";
import { mockEvaluator, payload } from "../src/modules/ai/mockEvaluator.js";
import { score, settings } from "../src/modules/ai/scoring.js";
const companies = [
  [
    "KhetCool",
    "agritech",
    "Pune",
    "Solar cold storage for farmer cooperatives",
  ],
  [
    "NidhiLedger",
    "fintech",
    "Bengaluru",
    "Invoice reconciliation for rural lenders",
  ],
  ["PaathLab", "edtech", "Jaipur", "Remote science labs for district schools"],
  [
    "SehatRelay",
    "healthtech",
    "Hyderabad",
    "Diagnostic sample logistics for clinics",
  ],
  [
    "SuryaMeter",
    "cleantech",
    "Ahmedabad",
    "Solar fleet performance monitoring",
  ],
  ["DockRoster", "SaaS", "Mumbai", "Shift planning for logistics operators"],
  ["NeemWeave", "D2C", "Surat", "Traceable cotton workwear"],
  ["MittiSense", "agritech", "Nashik", "Irrigation sensors for grape growers"],
  ["SetuBooks", "fintech", "Indore", "Bookkeeping for small distributors"],
  ["BhashaKit", "edtech", "Kochi", "Local language reading practice"],
  ["ArogyaCart", "healthtech", "Chennai", "Clinic inventory forecasting"],
  ["LoopBrick", "cleantech", "Nagpur", "Recycled masonry for small builders"],
  ["FleetPatch", "SaaS", "Noida", "Maintenance records for delivery fleets"],
  ["MilletBox", "D2C", "Mysuru", "Millet breakfasts from local mills"],
];
async function seed() {
  if (
    !env.ADMIN_EMAIL ||
    !env.ADMIN_PASSWORD ||
    env.ADMIN_PASSWORD.startsWith("__") ||
    env.ADMIN_PASSWORD.length < 8
  )
    throw new Error("Set ADMIN_EMAIL and a strong ADMIN_PASSWORD for seeding");
  const password =
    process.env.DEMO_PASSWORD ?? randomBytes(18).toString("base64url") + "1a";
  const hash = await bcrypt.hash(password, 12),
    adminHash = await bcrypt.hash(env.ADMIN_PASSWORD, 12);
  const admin = await db.user.upsert({
    where: { email: env.ADMIN_EMAIL.toLowerCase() },
    update: {},
    create: {
      email: env.ADMIN_EMAIL.toLowerCase(),
      name: "Platform administrator",
      role: "admin",
      is_verified: true,
      password_hash: adminHash,
    },
  });
  if (admin.role !== "admin")
    throw new Error("Admin email already belongs to another role");
  const cfg = await settings(),
    today = new Date();
  await db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(-7331)::text`;
      const users = async (
        email: string,
        name: string,
        role: "founder" | "investor",
        index: number,
      ) =>
        tx.user.upsert({
          where: { email },
          create: {
            email,
            name,
            role,
            is_verified: true,
            phone: "+91000000" + String(index).padStart(4, "0"),
            password_hash: hash,
          },
          update: { password_hash: hash },
        });
      const startups = [];
      for (const [
        i,
        [name, sector, location, tagline],
      ] of companies.entries()) {
        const strong = i < 6,
          u = await users(
            "founder" + (i + 1) + "@fledge.example",
            name + " founder",
            "founder",
            100 + i,
          );
        const description = tagline + " for underserved regional customers. ";
        const p = await tx.founder.upsert({
          where: { user_id: u.id },
          update: {},
          create: {
            user_id: u.id,
            company_name: name,
            tagline,
            sector,
            location,
            founded_on: new Date("2023-04-01"),
            stage: strong ? "revenue" : "mvp",
            problem: strong ? description.repeat(5) : "Supply is fragmented.",
            solution: strong ? description.repeat(5) : tagline,
            target_market: strong
              ? description.repeat(5)
              : "Local pilot partners",
            business_model: "Annual service agreements",
            revenue: strong ? 320000000 : 0,
            users_count: strong ? 18000 : 32,
            team_size: strong ? 12 : 2,
            ask_amount: strong ? 90000000 : 25000000,
            equity_offered: 8,
            use_of_funds: "Pilot expansion and hiring",
            roadmap_1y: strong ? description.repeat(4) : "Pilot",
            roadmap_3y: strong ? description.repeat(4) : "Expand",
            growth_plan: "Channel partners",
            competitors: "Local service providers",
            video_url: "https://example.org/demo/" + i,
            completion_pct: 100,
            status: "live",
          },
        });
        startups.push(p);
        if (!(await tx.holding.count({ where: { startup_id: p.id } }))) {
          await tx.holding.createMany({
            data: [
              { startup_id: p.id, holder_name: "Founders", percentage: 85 },
              {
                startup_id: p.id,
                holder_name: "Seed syndicate",
                percentage: 15,
              },
            ],
          });
          await tx.round.create({
            data: {
              startup_id: p.id,
              round_name: "Seed",
              amount: strong ? 20000000 : 500000,
              investors: "Demo Seed Network",
            },
          });
        }
        if (!p.current_ai_evaluation_id) {
          const full = await tx.founder.findUniqueOrThrow({
              where: { id: p.id },
              include: { round_startup_id: true, holding_startup_id: true },
            }),
            r = mockEvaluator(payload(full));
          const e = await tx.evaluation.create({
            data: {
              ...r,
              ...score(
                r.criteria_scores,
                cfg.rubric_weights,
                cfg.premium_threshold,
              ),
              improvement_tips: r.risks.slice(0, 2),
            },
          });
          await tx.founder.update({
            where: { id: p.id },
            data: { current_ai_evaluation_id: e.id },
          });
        }
      }
      for (let n = 0; n < 6; n++) {
        const u = await users(
          "investor" + (n + 1) + "@fledge.example",
          "Demo investor " + (n + 1),
          "investor",
          200 + n,
        );
        const inv = await tx.investor.upsert({
          where: { user_id: u.id },
          update: {},
          create: {
            user_id: u.id,
            organisation_name: [
              "Deccan Ventures",
              "Sahyadri Capital",
              "East Coast Angels",
              "Narmada Partners",
              "Malabar Fund",
              "Aravalli Network",
            ][n],
            org_type: "vc",
            interested_sectors: [companies[n][1]],
            verification_status:
              n < 4 ? "approved" : n === 4 ? "pending" : "rejected",
          },
        });
        if (n < 3) {
          const order = "seed_order_" + n;
          const sub = await tx.subscription.upsert({
            where: { payment_order_id: order },
            update: {},
            create: {
              investor_id: inv.id,
              plan: "monthly",
              payment_order_id: order,
              start_date: new Date(+today - 40 * 86400000),
              end_date: new Date(+today + (n === 2 ? -1 : 20) * 86400000),
              status: n === 2 ? "expired" : "active",
            },
          });
          await tx.payment.upsert({
            where: { gateway_order_id: order },
            update: {},
            create: {
              gateway_order_id: order,
              subscription_id: sub.id,
              currency: "INR",
              amount: cfg.monthly_price_inr * 100,
              status: "paid",
              gateway_payment_id: "seed_pay_" + n,
            },
          });
        }
        if (n >= 4) continue;
        const p = startups[6 + n],
          pair = { investor_id: inv.id, startup_id: p.id },
          status = n === 0 ? "accepted" : n === 1 ? "declined" : "pending";
        const interest = await tx.interest.upsert({
          where: { investor_id_startup_id: pair },
          update: {},
          create: { ...pair, status, responded_at: n < 2 ? today : null },
        });
        if (n === 0)
          await tx.connection.upsert({
            where: { interest_id: interest.id },
            create: { ...pair, interest_id: interest.id },
            update: {},
          });
        await tx.saved.upsert({
          where: { investor_id_startup_id: pair },
          update: {},
          create: pair,
        });
        if (!(await tx.view.count({ where: pair }))) {
          await tx.view.create({ data: pair });
          await tx.founder.update({
            where: { id: p.id },
            data: { views_count: { increment: 1 } },
          });
        }
        if (
          !(await tx.notification.count({
            where: { user_id: p.user_id, type: "interest_received" },
          }))
        )
          await tx.notification.create({
            data: {
              user_id: p.user_id,
              type: "interest_received",
              message:
                "A verified investor expressed interest in your startup.",
            },
          });
      }
    },
    { timeout: 180000, maxWait: 20000 },
  );
  console.log("Admin:", admin.email, "(password from ADMIN_PASSWORD)");
  console.log(
    "Demo founders: founder1@fledge.example through founder14@fledge.example",
  );
  console.log(
    "Demo investors: investor1@fledge.example through investor6@fledge.example",
  );
  console.log("Demo accounts only. Password:", password);
}
try {
  await seed();
} finally {
  await db.$disconnect();
}
