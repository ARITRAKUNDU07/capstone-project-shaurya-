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

const rawUrl =
  process.env.DATABASE_URL ||
  process.env.NETLIFY_DATABASE_URL ||
  process.env.NETLIFY_DB_URL;

const databaseUrl =
  rawUrl && rawUrl.trim().length > 0
    ? normalizeUrl(rawUrl)
    : "postgresql://placeholder:placeholder@localhost:5432/placeholder";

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
