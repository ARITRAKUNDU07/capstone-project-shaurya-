import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

/**
 * Normalises cloud PostgreSQL URLs (Neon, Supabase pooler, Railway, Render, Aiven)
 * so `pg` uses libpq-compatible SSL semantics (`uselibpqcompat=true`) and avoids
 * `SELF_SIGNED_CERT_IN_CHAIN` failures on managed connection poolers.
 */
export function normalizeDatabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    const isLocal = host === "localhost" || host === "127.0.0.1" || host === "::1";
    if (!isLocal) {
      const sslmode = parsed.searchParams.get("sslmode");
      if (!sslmode && /\.(supabase\.co|supabase\.com|neon\.tech|aivencloud\.com|railway\.app|render\.com)$/i.test(host)) {
        parsed.searchParams.set("sslmode", "require");
      }
      const effectiveSsl = parsed.searchParams.get("sslmode");
      if ((effectiveSsl === "require" || effectiveSsl === "prefer") && !parsed.searchParams.has("uselibpqcompat")) {
        parsed.searchParams.set("uselibpqcompat", "true");
      }
      return parsed.toString();
    }
  } catch {
    // Return trimmed string unchanged if URL parsing fails so Prisma/pg reports a standard error.
  }
  return trimmed;
}

/**
 * Resolves the PostgreSQL connection string from `DATABASE_URL` or Netlify's managed DB variables.
 */
export function resolveDatabaseUrl(): string | undefined {
  const raw =
    process.env.DATABASE_URL ||
    process.env.NETLIFY_DATABASE_URL ||
    process.env.NETLIFY_DB_URL;
  return raw && raw.trim().length > 0 ? normalizeDatabaseUrl(raw) : undefined;
}

export type DbSetupIssue =
  | { code: "DB_URL_MISSING"; title: string; detail: string }
  | { code: "DB_URL_LOCALHOST_ON_CLOUD"; title: string; detail: string }
  | { code: "DB_SCHEMA_MISSING"; title: string; detail: string }
  | { code: "DB_UNREACHABLE"; title: string; detail: string };

/**
 * Inspects a runtime database error (or current env) and returns a safe, non-sensitive
 * deployment diagnostic if the database is missing or misconfigured.
 */
export function diagnoseDatabaseIssue(err?: unknown): DbSetupIssue | null {
  const url = resolveDatabaseUrl();
  if (!url) {
    return {
      code: "DB_URL_MISSING",
      title: "DATABASE_URL is not configured in this deployment",
      detail:
        "Add a cloud PostgreSQL connection string (e.g. Neon or Supabase) as DATABASE_URL and a 32+ character JWT_SECRET in Netlify → Site configuration → Environment variables, then trigger a new deploy.",
    };
  }

  const isCloudRuntime = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL);
  if (isCloudRuntime && /@(127\.0\.0\.1|localhost)(:|\/)/i.test(url)) {
    return {
      code: "DB_URL_LOCALHOST_ON_CLOUD",
      title: "DATABASE_URL points to localhost (127.0.0.1) on a cloud server",
      detail:
        "127.0.0.1 only exists on your local machine. Replace DATABASE_URL in Netlify Environment Variables with a hosted PostgreSQL URL (Neon or Supabase), then redeploy.",
    };
  }

  if (!err) return null;
  const msg = err instanceof Error ? err.message : String(err);
  const code = typeof err === "object" && err !== null ? (err as { code?: unknown }).code : undefined;

  if (code === "P2021" || /does not exist in the current database|relation .* does not exist/i.test(msg)) {
    return {
      code: "DB_SCHEMA_MISSING",
      title: "Database tables have not been migrated yet",
      detail:
        "Trigger a fresh Netlify deploy (Deploys → Trigger deploy → Deploy site) after saving DATABASE_URL so the build script runs `prisma migrate deploy` and seeds the initial catalogue.",
    };
  }

  if (
    code === "P1001" ||
    code === "P1000" ||
    /Can't reach database server|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|SELF_SIGNED_CERT|password authentication failed|DATABASE_URL is not set/i.test(
      msg,
    )
  ) {
    return {
      code: "DB_UNREACHABLE",
      title: "Cannot connect to the configured PostgreSQL database",
      detail:
        "Verify that DATABASE_URL in your hosting Environment Variables is valid, active, and reachable from the internet, then trigger a redeploy.",
    };
  }

  return null;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function getClient(): PrismaClient {
  if (globalForPrisma.prisma) return globalForPrisma.prisma;
  const connectionString = resolveDatabaseUrl();
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Add a PostgreSQL connection string in your hosting Environment Variables.",
    );
  }
  const adapter = new PrismaPg({ connectionString });
  const client = new PrismaClient({ adapter });
  globalForPrisma.prisma = client;
  return client;
}

/**
 * Lazily initialised PrismaClient proxy: importing `@/lib/db` during `next build`
 * never throws until an actual database query executes.
 */
export const db: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
