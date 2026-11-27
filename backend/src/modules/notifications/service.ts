import type { Prisma } from "@prisma/client";
import { deliver } from "../../lib/mail.js";
import { db } from "../../lib/db.js";
export const notify = (
  tx: Prisma.TransactionClient,
  user_id: number,
  type: string,
  message: string,
  meta?: Prisma.InputJsonObject,
) => tx.notification.create({ data: { user_id, type, message, meta } });
export async function emailNotice(
  user_id: number,
  type: string,
  message: string,
) {
  const to = await db.user.findUnique({
    where: { id: user_id },
    select: { email: true },
  });
  if (to) deliver(to.email, type, message);
}
