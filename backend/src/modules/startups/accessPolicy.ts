import type { Category, Prisma } from "@prisma/client";
import { db } from "../../lib/db.js";
import { fail } from "../../lib/http.js";
export const live = {
  status: "live",
  user: { is_active: true },
} satisfies Prisma.FounderWhereInput;
export const active = (now = new Date()) => ({
  status: "active" as const,
  start_date: { lte: now },
  end_date: { gt: now },
});
export async function verifiedInvestor(
  user_id: number,
  client: Prisma.TransactionClient = db,
) {
  const investor = await client.investor.findUnique({ where: { user_id } });
  if (investor?.verification_status !== "approved")
    fail(403, "INVESTOR_NOT_VERIFIED", "Organisation approval required");
  return investor;
}
export const subscribed = async (
  investor_id: number,
  client: Prisma.TransactionClient = db,
) =>
  Boolean(
    await client.subscription.count({ where: { investor_id, ...active() } }),
  );
export const category = (p: {
  category_override: Category | null;
  current_ai_evaluation: { category: Category } | null;
}) => p.category_override ?? p.current_ai_evaluation?.category ?? "normal";
export function requireActiveSubscription(isActive: boolean) {
  if (!isActive)
    fail(403, "PREMIUM_LOCKED", "Choose a Premium plan to view this startup");
}
export async function accessible(
  userId: number,
  startupId: number,
  client: Prisma.TransactionClient = db,
) {
  const investor = await verifiedInvestor(userId, client);
  const startup = await client.founder.findFirst({
    where: { id: startupId, ...live },
    include: { current_ai_evaluation: true },
  });
  if (!startup) fail(404, "NOT_FOUND", "Startup unavailable");
  if (category(startup) === "premium")
    requireActiveSubscription(await subscribed(investor.id, client));
  return { startup, investor };
}
