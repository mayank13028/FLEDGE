import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { completion } from "../src/modules/founder/profile.ts";

// This is an explicit, one-time import. Normal service startup only runs Prisma migrations.
const target = new URL(process.env.DATABASE_URL);
target.searchParams.set("schema", "fledge");
const db = new PrismaClient({ datasourceUrl: target.href });
const tables = [
  "users",
  "founder_profiles",
  "investor_profiles",
  "funding_history",
  "shareholding",
  "ai_evaluations",
  "subscriptions",
  "payments",
  "interests",
  "saved_startups",
  "startup_views",
  "notifications",
  "admin_overrides",
];
const quote = (name) => '"' + name.replaceAll('"', '""') + '"';
const expressions = {
  users: { email: "lower(trim(s.email))" },
  ai_evaluations: {
    criteria_reasons: "'{}'::jsonb",
    strengths: "ARRAY(SELECT jsonb_array_elements_text(s.strengths))",
    risks: "ARRAY(SELECT jsonb_array_elements_text(s.risks))",
    missing_fields: "ARRAY[]::text[]",
    improvement_tips: "ARRAY[]::text[]",
  },
  investor_profiles: { preferred_stages: 'ARRAY[]::fledge."Stage"[]' },
  payments: {
    status: "CASE WHEN s.status = 'succeeded' THEN 'paid' ELSE s.status END",
    gateway_order_id: "'legacy_payment_' || s.id",
  },
  notifications: { type: "'legacy'" },
};

async function copy(tx) {
  await tx.$executeRawUnsafe("SET LOCAL TIME ZONE 'UTC'");
  await tx.$executeRawUnsafe("SET LOCAL lock_timeout = '8s'");
  await tx.$executeRawUnsafe(
    "LOCK TABLE " +
      tables.map((t) => "public." + quote(t)).join(", ") +
      " IN SHARE MODE",
  );
  const targetTables = await tx.$queryRawUnsafe(
    "SELECT tablename::text AS name FROM pg_tables WHERE schemaname='fledge' AND tablename <> '_prisma_migrations' ORDER BY tablename",
  );
  if (!targetTables.length)
    throw Error("Apply the Prisma migrations to fledge first.");
  await tx.$executeRawUnsafe(
    "LOCK TABLE " +
      targetTables.map((t) => "fledge." + quote(t.name)).join(", ") +
      " IN EXCLUSIVE MODE",
  );
  const occupied = await tx.$queryRawUnsafe(
    targetTables
      .map((t) => "SELECT 1 FROM fledge." + quote(t.name))
      .join(" UNION ALL ") + " LIMIT 1",
  );
  if (occupied.length)
    throw Error(
      "The target schema must be empty. Existing target rows were preserved.",
    );
  const badMoney = await tx.$queryRawUnsafe(`SELECT 1 FROM (
    SELECT revenue AS value FROM public.founder_profiles UNION ALL
    SELECT ask_amount FROM public.founder_profiles UNION ALL SELECT amount FROM public.funding_history
    UNION ALL SELECT amount FROM public.payments) amounts WHERE value <> trunc(value) LIMIT 1`);
  if (badMoney.length)
    throw Error("Fractional paise found. No rows were committed.");
  const metadata =
    await tx.$queryRawUnsafe(`SELECT n.nspname::text AS schema, c.relname::text AS tbl,
    a.attname::text AS col, format_type(a.atttypid,a.atttypmod) AS type
    FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE n.nspname IN ('public','fledge') AND c.relkind='r' AND a.attnum>0 AND NOT a.attisdropped ORDER BY a.attnum`);
  const counts = {};
  for (const table of tables) {
    const source = metadata.filter(
      (x) => x.schema === "public" && x.tbl === table,
    );
    const dest = metadata.filter(
      (x) => x.schema === "fledge" && x.tbl === table,
    );
    const extras = expressions[table] ?? {};
    if (
      !source.length ||
      source.some((s) => !dest.some((d) => d.col === s.col))
    )
      throw Error("Unexpected source columns: " + table);
    const fields = dest.filter(
      (d) =>
        source.some((s) => s.col === d.col) || Object.hasOwn(extras, d.col),
    );
    const names = fields.map((d) => quote(d.col)).join(", ");
    const projected = fields
      .map(
        (d) =>
          "(" +
          (extras[d.col] ?? "s." + quote(d.col)) +
          ")::" +
          d.type +
          " AS " +
          quote(d.col),
      )
      .join(", ");
    const src = "SELECT " + projected + " FROM public." + quote(table) + " s";
    const dst = "fledge." + quote(table);
    const inserted = await tx.$executeRawUnsafe(
      "INSERT INTO " + dst + " (" + names + ") " + src,
    );
    const actual = "SELECT " + names + " FROM " + dst;
    const difference = await tx.$queryRawUnsafe(
      "WITH expected AS (" +
        src +
        "), actual AS (" +
        actual +
        ") SELECT EXISTS ((SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL (SELECT * FROM actual EXCEPT ALL SELECT * FROM expected)) AS differs",
    );
    if (difference[0].differs) throw Error("Row comparison failed: " + table);
    counts[table] = inserted;
  }
  await tx.$executeRawUnsafe(`UPDATE fledge.founder_profiles f SET
    current_ai_evaluation_id=(SELECT id FROM fledge.ai_evaluations e WHERE e.startup_id=f.id ORDER BY e.created_at DESC,e.id DESC LIMIT 1),
    category_override=(SELECT new_category FROM fledge.admin_overrides o WHERE o.startup_id=f.id ORDER BY o.created_at DESC,o.id DESC LIMIT 1)`);
  const founders = await tx.founder.findMany({
    include: { holding_startup_id: { select: { id: true } } },
  });
  for (const founder of founders) {
    const pct = completion({
      ...founder,
      shareholding: founder.holding_startup_id,
    }).percent;
    await tx.$executeRaw`UPDATE fledge.founder_profiles SET completion_pct=${pct} WHERE id=${founder.id}`;
  }
  await tx.$executeRawUnsafe(`INSERT INTO fledge.connections (interest_id,investor_id,startup_id,created_at)
    SELECT id,investor_id,startup_id,coalesce(responded_at,created_at) FROM fledge.interests WHERE status='accepted'`);
  await tx.$executeRawUnsafe(`INSERT INTO fledge.audit_logs (actor_user_id,action,entity,entity_id,metadata,created_at)
    SELECT admin_id,'category_override','startup',startup_id,jsonb_build_object('reason',reason,'source','legacy'),created_at FROM fledge.admin_overrides`);
  await tx.$executeRawUnsafe(`INSERT INTO fledge.ai_jobs (startup_id)
    SELECT id FROM fledge.founder_profiles WHERE status='under_review'`);
  for (const table of tables) {
    const [row] = await tx.$queryRawUnsafe(
      "SELECT coalesce(max(id)::bigint,0)+1 AS next FROM fledge." +
        quote(table),
    );
    await tx.$executeRawUnsafe(
      "ALTER SEQUENCE fledge." +
        quote(table + "_id_seq") +
        " RESTART WITH " +
        row.next,
    );
  }
  const [checks] = await tx.$queryRawUnsafe(`SELECT
    (SELECT count(*) FROM fledge.connections)=(SELECT count(*) FROM public.interests WHERE status='accepted') AS contacts,
    NOT EXISTS(SELECT 1 FROM fledge.founder_profiles f WHERE f.status='live' AND f.current_ai_evaluation_id IS NULL) AS live_evaluations,
    NOT EXISTS(SELECT 1 FROM fledge.founder_profiles f JOIN fledge.ai_evaluations e ON e.id=f.current_ai_evaluation_id WHERE e.startup_id<>f.id) AS evaluation_owners`);
  if (Object.values(checks).includes(false))
    throw Error("Derived relationship verification failed.");
  return counts;
}
try {
  const counts = await db.$transaction(copy, {
    timeout: 240000,
    maxWait: 30000,
  });
  console.log("Committed and verified legacy rows by table:", counts);
} catch (err) {
  // Prisma database error details may contain the failing row's personal data.
  console.error(
    "Import failed:",
    err.code ?? (err.constructor === Error ? err.message : err.name),
    err.meta?.code ?? "",
  );
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
