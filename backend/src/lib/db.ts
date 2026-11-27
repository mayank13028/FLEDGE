import { Prisma, PrismaClient } from "@prisma/client";
import { env } from "../config/env.js";
export const db = new PrismaClient();

// Raw SQL must address the same schema as Prisma even when the server's search_path is public.
const schema = new URL(env.DATABASE_URL).searchParams.get("schema") ?? "public";
export function sqlTable(
  name:
    | "users"
    | "founder_profiles"
    | "investor_profiles"
    | "interests"
    | "ai_jobs",
) {
  return Prisma.raw('"' + schema.replaceAll('"', '""') + '"."' + name + '"');
}
