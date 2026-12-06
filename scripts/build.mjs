/**
 * Production & CI build orchestrator (`npm run build`):
 * 1. Generates the Prisma Client.
 * 2. When running on Netlify/CI with a remote PostgreSQL `DATABASE_URL` (or `NETLIFY_DATABASE_URL`),
 *    automatically deploys pending Prisma migrations and seeds initial demo data if the DB is empty.
 *    If `DATABASE_URL` is not set during the build, skips DB migration cleanly so `next build` still succeeds.
 * 3. Runs `next build`.
 */
import { spawnSync } from "node:child_process";

function run(cmd, envOverride) {
  const res = spawnSync(cmd, {
    stdio: "inherit",
    shell: true,
    env: envOverride ? { ...process.env, ...envOverride } : process.env,
  });
  if (res.status !== 0) {
    process.exit(res.status ?? 1);
  }
}

const dbUrl = (
  process.env.DATABASE_URL ||
  process.env.NETLIFY_DATABASE_URL ||
  process.env.NETLIFY_DB_URL ||
  ""
).trim();

const isCiOrNetlify = Boolean(process.env.NETLIFY || process.env.CI);
const isLocalhostDb = /@(127\.0\.0\.1|localhost)(:|\/)/i.test(dbUrl);

// 1. Always generate Prisma client
run("npx prisma generate");

// 2. Auto-migrate & seed once on Netlify/CI when a remote database URL is configured
if (isCiOrNetlify) {
  if (dbUrl && !isLocalhostDb) {
    console.log("[build] Remote DATABASE_URL detected on CI — applying Prisma migrations...");
    run("npx prisma migrate deploy", { DATABASE_URL: dbUrl });

    // Seed demo catalogue/admin if database has 0 categories
    const checkSeed = spawnSync(
      'npx tsx -e "import { db } from \'./src/lib/db\'; const n = await db.category.count(); await db.$disconnect(); process.exit(n === 0 ? 10 : 0);"',
      {
        stdio: "inherit",
        shell: true,
        env: { ...process.env, DATABASE_URL: dbUrl },
      },
    );
    if (checkSeed.status === 10) {
      console.log("[build] Empty database detected — seeding initial categories, products, and demo accounts...");
      run("npx tsx prisma/seed.ts", { DATABASE_URL: dbUrl });
    }
  } else {
    console.warn(
      "[build] No remote DATABASE_URL set at build time — skipping migrations. Remember to set DATABASE_URL and JWT_SECRET in Netlify Environment Variables.",
    );
  }
}

// 3. Build Next.js production bundle
run("npx next build");
