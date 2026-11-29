import { PrismaClient } from "@prisma/client";
import "dotenv/config";
import { companies } from "../prisma/companies.js";
const db = new PrismaClient();
try {
  const updates = await db.$transaction(
    companies.map(([name], index) =>
      db.founder.updateMany({
        where: {
          company_name: name,
          user: {
            role: "founder",
            email: "founder" + (index + 1) + "@fledge.example",
          },
          OR: [{ logo_url: null }, { logo_url: "" }],
        },
        data: { logo_url: "/logos/" + name.toLowerCase() + ".svg" },
      }),
    ),
  );
  console.log(
    "Seeded company logos updated:",
    updates.reduce((sum, row) => sum + row.count, 0),
  );
} finally {
  await db.$disconnect();
}
