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

function normalizeUrl(raw) {
  let trimmed = raw.trim().replace(/^psql\s+/i, "").trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    trimmed = trimmed.slice(1, -1).trim();
  }
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (host !== "localhost" && host !== "127.0.0.1" && host !== "::1") {
      if (!parsed.searchParams.get("sslmode") && /\.(supabase\.co|supabase\.com|neon\.tech|aivencloud\.com|railway\.app|render\.com)$/i.test(host)) {
        parsed.searchParams.set("sslmode", "require");
      }
      const ssl = parsed.searchParams.get("sslmode");
      if ((ssl === "require" || ssl === "prefer") && !parsed.searchParams.has("uselibpqcompat")) {
        parsed.searchParams.set("uselibpqcompat", "true");
      }
      return parsed.toString();
    }
  } catch {
    // ignore
  }
  return trimmed;
}

const isCiOrNetlify = Boolean(process.env.NETLIFY || process.env.VERCEL || process.env.RENDER || process.env.CI);

const candidates = [
  process.env.DATABASE_URL,
  process.env.POSTGRES_URL,
  process.env.POSTGRES_PRISMA_URL,
  process.env.NETLIFY_DATABASE_URL,
  process.env.NETLIFY_DB_URL,
]
  .filter((v) => typeof v === "string" && v.trim().length > 0)
  .map(normalizeUrl);

const dbUrl =
  (isCiOrNetlify
    ? candidates.find(
        (u) =>
          /^postgres(ql)?:\/\//i.test(u) &&
          !/@db\.[a-z0-9-]+\.supabase\.co(?::\d+)?\//i.test(u) &&
          !/@(127\.0\.0\.1|localhost)(:|\/)/i.test(u),
      ) ?? candidates[0]
    : candidates[0]) ?? "";

const isLocalhostDb = /@(127\.0\.0\.1|localhost)(:|\/)/i.test(dbUrl);
const isIpv6DirectSupabase = /@db\.[a-z0-9-]+\.supabase\.co(?::\d+)?\//i.test(dbUrl);
const hasValidPgScheme = /^postgres(ql)?:\/\//i.test(dbUrl);

// 1. Always generate Prisma client
run("npx prisma generate");

// 2. Auto-migrate & seed once on CI when a remote PostgreSQL URL is configured
if (isCiOrNetlify) {
  if (dbUrl && !hasValidPgScheme) {
    console.error(
      "[build] ERROR: DATABASE_URL does not start with postgresql:// or postgres://. " +
        "Make sure you pasted the PostgreSQL Connection String from Supabase (Connect -> Connection String -> Session pooler), " +
        "NOT the https://*.supabase.co Project URL and without surrounding quotes.",
    );
    process.exit(1);
  } else if (isIpv6DirectSupabase) {
    console.warn(
      "[build] WARNING: DATABASE_URL uses Supabase's IPv6-only Direct host (db.<ref>.supabase.co), which Netlify cannot reach over IPv4. Switch DATABASE_URL in Netlify to Supabase's Session Pooler (.pooler.supabase.com:5432) and redeploy!",
    );
  } else if (dbUrl && !isLocalhostDb) {
    // On Supabase Supavisor (`*.pooler.supabase.com:6543` transaction mode), Prisma migrations
    // require session mode (`:5432`) on the same pooler host unless DIRECT_URL is provided.
    let migrationUrl = process.env.DIRECT_URL ? normalizeUrl(process.env.DIRECT_URL) : dbUrl;
    if (!process.env.DIRECT_URL && /\.pooler\.supabase\.com:6543\b/i.test(migrationUrl)) {
      migrationUrl = migrationUrl.replace(/\.pooler\.supabase\.com:6543\b/i, ".pooler.supabase.com:5432");
      migrationUrl = migrationUrl.replace(/([?&])pgbouncer=true(&|$)/i, "$1").replace(/[?&]$/, "");
    }

    console.log("[build] Remote DATABASE_URL detected on CI — applying Prisma migrations...");
    run("npx prisma migrate deploy", { DATABASE_URL: migrationUrl });

    // Seed demo catalogue/admin if database has 0 categories
    const checkSeed = spawnSync(
      'npx tsx -e "import { db } from \'./src/lib/db\'; const n = await db.category.count(); await db.$disconnect(); process.exit(n === 0 ? 10 : 0);"',
      {
        stdio: "inherit",
        shell: true,
        env: { ...process.env, DATABASE_URL: migrationUrl },
      },
    );
    if (checkSeed.status === 10) {
      console.log("[build] Empty database detected — seeding initial categories, products, and demo accounts...");
      run("npx tsx prisma/seed.ts", { DATABASE_URL: migrationUrl });
    }
  } else {
    console.warn(
      "[build] No remote DATABASE_URL set at build time — skipping migrations. Remember to set DATABASE_URL and JWT_SECRET in Netlify Environment Variables.",
    );
  }
}

// 3. Build Next.js production bundle
run("npx next build");
