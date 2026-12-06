import "dotenv/config";
import { defineConfig } from "prisma/config";

function normalizeUrl(raw: string): string {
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
    // ignore malformed URL here
  }
  return trimmed;
}

const candidates = [
  process.env.DATABASE_URL,
  process.env.POSTGRES_URL,
  process.env.POSTGRES_PRISMA_URL,
  process.env.NETLIFY_DATABASE_URL,
  process.env.NETLIFY_DB_URL,
]
  .filter((v): v is string => typeof v === "string" && v.trim().length > 0)
  .map(normalizeUrl);

const isCloud = Boolean(process.env.NETLIFY || process.env.VERCEL || process.env.RENDER || process.env.CI);
const preferred = isCloud
  ? candidates.find(
      (u) =>
        /^postgres(ql)?:\/\//i.test(u) &&
        !/@db\.[a-z0-9-]+\.supabase\.co(?::\d+)?\//i.test(u) &&
        !/@(127\.0\.0\.1|localhost)(:|\/)/i.test(u),
    ) ?? candidates[0]
  : candidates[0];

const databaseUrl = preferred ?? "postgresql://placeholder:placeholder@localhost:5432/placeholder";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: databaseUrl,
  },
});
