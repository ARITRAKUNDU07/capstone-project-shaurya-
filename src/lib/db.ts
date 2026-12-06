import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { HttpError } from "@/lib/http-error";

/**
 * Normalises cloud PostgreSQL URLs (Neon, Supabase pooler, Railway, Render, Aiven)
 * so `pg` uses libpq-compatible SSL semantics (`uselibpqcompat=true`) and avoids
 * `SELF_SIGNED_CERT_IN_CHAIN` failures on managed connection poolers.
 */
export function normalizeDatabaseUrl(raw: string): string {
  // Strip accidental surrounding quotes or `psql` prefix when pasted into hosting env var forms.
  let trimmed = raw.trim().replace(/^psql\s+/i, "").trim();
  if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    trimmed = trimmed.slice(1, -1).trim();
  }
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
 * Resolves the PostgreSQL connection string from `DATABASE_URL`, Vercel Storage / Supabase
 * integration variables (`POSTGRES_URL`, `POSTGRES_PRISMA_URL`), or Netlify DB variables.
 * If `DATABASE_URL` is set to an IPv6-only Supabase direct host (`db.<ref>.supabase.co`)
 * while Vercel's pooler URL (`POSTGRES_URL` / `POSTGRES_PRISMA_URL`) is present, prefer the pooler URL.
 */
export function resolveDatabaseUrl(): string | undefined {
  const candidates = [
    process.env.DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.POSTGRES_PRISMA_URL,
    process.env.NETLIFY_DATABASE_URL,
    process.env.NETLIFY_DB_URL,
  ]
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
    .map(normalizeDatabaseUrl);

  if (candidates.length === 0) return undefined;

  const isCloudRuntime = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL || process.env.RENDER);
  if (isCloudRuntime) {
    const ipv4Ready = candidates.find(
      (u) => /^postgres(ql)?:\/\//i.test(u) && !/@db\.[a-z0-9-]+\.supabase\.co(?::\d+)?\//i.test(u) && !/@(127\.0\.0\.1|localhost)(:|\/)/i.test(u),
    );
    if (ipv4Ready) return ipv4Ready;
  }

  return candidates[0];
}

export type DbSetupIssue =
  | { code: "DB_URL_MISSING"; title: string; detail: string }
  | { code: "DB_URL_LOCALHOST_ON_CLOUD"; title: string; detail: string }
  | { code: "DB_IPV6_DIRECT_HOST"; title: string; detail: string }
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
        "Add your Supabase Session Pooler connection string (starting with postgresql://) as DATABASE_URL and a 32+ character JWT_SECRET in your hosting Environment Variables, then redeploy.",
    };
  }

  if (!/^postgres(ql)?:\/\//i.test(url)) {
    return {
      code: "DB_UNREACHABLE",
      title: "DATABASE_URL must start with postgresql:// (not https://)",
      detail:
        "It looks like an HTTP/Supabase project URL was pasted instead of the PostgreSQL connection string. Open Supabase → Connect → Connection String → Method: Session pooler, and copy the postgresql://postgres.<ref>:PASSWORD@aws-0-<region>.pooler.supabase.com:5432/postgres URI.",
    };
  }

  const isCloudRuntime = Boolean(process.env.NETLIFY || process.env.AWS_LAMBDA_FUNCTION_NAME || process.env.VERCEL);
  if (isCloudRuntime && /@(127\.0\.0\.1|localhost)(:|\/)/i.test(url)) {
    return {
      code: "DB_URL_LOCALHOST_ON_CLOUD",
      title: "DATABASE_URL points to localhost (127.0.0.1) on a cloud server",
      detail:
        "127.0.0.1 only exists on your local machine. Replace DATABASE_URL in Netlify Environment Variables with your Supabase Session Pooler URL (.pooler.supabase.com:5432), then redeploy.",
    };
  }

  // Supabase `db.<ref>.supabase.co` is IPv6-only on free plans and unreachable from IPv4 AWS Lambda / Netlify Functions.
  const directMatch = url.match(/@db\.([a-z0-9-]+)\.supabase\.co(?::\d+)?\//i);
  if (isCloudRuntime && directMatch) {
    const ref = directMatch[1];
    return {
      code: "DB_IPV6_DIRECT_HOST",
      title: `DATABASE_URL uses Supabase's IPv6-only Direct host (db.${ref}.supabase.co)`,
      detail: `Netlify serverless functions use IPv4 and cannot reach db.${ref}.supabase.co. In Supabase Dashboard → Connect → Connection String, change Method from "Direct connection" to "Session pooler" (postgresql://postgres.${ref}:YOUR_PASSWORD@aws-0-<region>.pooler.supabase.com:5432/postgres), update DATABASE_URL in Netlify, and trigger a new deploy.`,
    };
  }

  if (!err) return null;
  const msg = err instanceof Error ? err.message : String(err);
  const code = typeof err === "object" && err !== null ? (err as { code?: unknown }).code : undefined;

  if (code === "DB_IPV6_DIRECT_HOST" && err instanceof HttpError) {
    return {
      code: "DB_IPV6_DIRECT_HOST",
      title: "DATABASE_URL uses Supabase's IPv6-only Direct host",
      detail: err.message,
    };
  }

  if (code === "P2021" || /does not exist in the current database|relation .* does not exist/i.test(msg)) {
    return {
      code: "DB_SCHEMA_MISSING",
      title: "Database tables have not been migrated yet",
      detail:
        "Trigger a fresh Netlify deploy (Deploys → Trigger deploy → Deploy site) after saving DATABASE_URL so the build script runs `prisma migrate deploy` and seeds the 20 demo products.",
    };
  }

  if (
    code === "P1001" ||
    code === "P1000" ||
    /Can't reach database server|timeout exceeded when trying to connect|Connection terminated|ECONNREFUSED|ENOTFOUND|ETIMEDOUT|ENETUNREACH|SELF_SIGNED_CERT|Tenant or user not found|password authentication failed|DATABASE_URL is not set/i.test(
      msg,
    )
  ) {
    const authFailed = /password authentication failed/i.test(msg);
    const tenantFailed = /Tenant or user not found/i.test(msg);
    return {
      code: "DB_UNREACHABLE",
      title: authFailed
        ? "Database password authentication failed"
        : tenantFailed
          ? "Supabase pooler username or region mismatch"
          : "Cannot connect to the configured PostgreSQL database",
      detail: authFailed
        ? "Double-check the database password inside DATABASE_URL in Netlify Environment Variables (remove any [ ] brackets and URL-encode special characters like @ as %40), then redeploy."
        : tenantFailed
          ? "When using Supabase's pooler (.pooler.supabase.com), the username must be `postgres.<project-ref>` (copied directly from Supabase → Connect → Session pooler)."
          : "Ensure DATABASE_URL in Netlify uses your Supabase Session Pooler URL (.pooler.supabase.com:5432, not db.<ref>.supabase.co), then trigger a redeploy.",
    };
  }

  return null;
}

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient; prismaUrl?: string };

function getClient(): PrismaClient {
  const precheck = diagnoseDatabaseIssue();
  if (precheck) {
    throw new HttpError(503, precheck.code, `${precheck.title}. ${precheck.detail}`);
  }

  const connectionString = resolveDatabaseUrl()!;
  if (globalForPrisma.prisma && globalForPrisma.prismaUrl === connectionString) {
    return globalForPrisma.prisma;
  }

  // Bound connection timeout to 4.5s so unreachable hosts fail fast instead of hitting
  // Netlify's 10-second serverless function hard timeout.
  const adapter = new PrismaPg({
    connectionString,
    connectionTimeoutMillis: 4500,
    idleTimeoutMillis: 10000,
    max: 5,
  });
  const client = new PrismaClient({ adapter });
  globalForPrisma.prisma = client;
  globalForPrisma.prismaUrl = connectionString;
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
