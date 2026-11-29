import { db } from "../../lib/db.js";
import { category, subscribed } from "./accessPolicy.js";

// Resolve the whole page under the same visibility rules as startup details.
export async function companyIdentities(uid: number, ids: number[]) {
  const result = new Map<
    number,
    { company_name: string | null; logo_url: string | null }
  >();
  if (!ids.length) return result;
  const [profiles, investor] = await Promise.all([
    db.founder.findMany({
      where: { id: { in: ids } },
      select: {
        id: true,
        user_id: true,
        company_name: true,
        logo_url: true,
        status: true,
        user: { select: { is_active: true } },
        category_override: true,
        current_ai_evaluation: { select: { category: true } },
      },
    }),
    db.investor.findUnique({
      where: { user_id: uid },
      select: { id: true, verification_status: true },
    }),
  ]);
  const approved = investor?.verification_status === "approved";
  const premium = approved && (await subscribed(investor.id));
  for (const p of profiles) {
    if (
      p.user_id === uid ||
      (approved &&
        p.status === "live" &&
        p.user.is_active &&
        (premium || category(p) !== "premium"))
    ) {
      result.set(p.id, { company_name: p.company_name, logo_url: p.logo_url });
    }
  }
  return result;
}

export async function withCompany<T extends { startup_id: number }>(
  uid: number,
  rows: T[],
) {
  const companies = await companyIdentities(
    uid,
    rows.map((row) => row.startup_id),
  );
  return rows.map((row) => ({ ...row, ...companies.get(row.startup_id) }));
}
