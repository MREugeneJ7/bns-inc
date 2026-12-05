import "dotenv/config";
import { and, eq } from "drizzle-orm";
import { db, pool } from "../src/db";
import { users } from "../src/db/schema";
import { seedDemoData } from "../src/lib/seed";

/** Resets the shared demo workspace. Real user accounts are left untouched. */
async function main() {
  await db.insert(users).values({ username: "demo", isDemo: true }).onConflictDoNothing();
  const [demo] = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.username, "demo"), eq(users.isDemo, true)))
    .limit(1);
  if (!demo) throw new Error("demo user missing");
  const result = await seedDemoData(demo.id, { displayName: "Álex" });
  console.log(`yafta: demo user #${demo.id} seeded with ${result.transactions} transactions.`);
  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
