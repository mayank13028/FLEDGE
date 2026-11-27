import { randomUUID } from "node:crypto";
import { db } from "../src/lib/db.js";
import { issue } from "../src/modules/auth/tokens.js";
import type { Role, Verification } from "@prisma/client";
export const profile = {
  company_name: "Kisan Cold Chain",
  tagline: "Solar cooling at the farm gate",
  sector: "agritech",
  stage: "revenue",
  location: "Pune",
  problem: "Farmers lose fresh produce during hot weather. ".repeat(4),
  solution: "Lease solar cold storage units to village cooperatives. ".repeat(
    4,
  ),
  target_market:
    "Smallholder farmer cooperatives supplying weekly regional produce markets. ".repeat(
      4,
    ),
  business_model: "Monthly cold storage rental",
  revenue: 400000000,
  users_count: 21000,
  team_size: 13,
  ask_amount: 90000000,
  equity_offered: 8,
  use_of_funds: "Build ten more hubs",
  roadmap_1y:
    "Open ten collection hubs in districts with signed purchase agreements. ".repeat(
      3,
    ),
  roadmap_3y:
    "Expand to three states using existing cooperative partnerships. ".repeat(
      3,
    ),
  growth_plan: "Pilot each site before scaling",
  competitors: "Regional warehouses",
  shareholding: [{ holder_name: "Founding team", percentage: 100 }],
  funding_history: [
    { round_name: "Seed", amount: 40000000, investors: "Demo Fund" },
  ],
  video_url: "https://example.org/demo",
};
export async function actor(role: Role, verification?: Verification) {
  const user = await db.user.create({
    data: {
      role,
      is_verified: true,
      name: "Demo " + role,
      email: randomUUID() + "@example.test",
      phone: "+919876543210",
      password_hash: "disabled",
    },
  });
  const investor =
    role === "investor"
      ? await db.investor.create({
          data: {
            user_id: user.id,
            verification_status: verification ?? "pending",
          },
        })
      : null;
  return { user, investor, token: "Bearer " + issue(user.id, "access").token };
}
