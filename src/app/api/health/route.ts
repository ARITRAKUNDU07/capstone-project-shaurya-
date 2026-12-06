import { NextResponse } from "next/server";
import { db, diagnoseDatabaseIssue, resolveDatabaseUrl } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Safe deployment health endpoint (`/api/health`).
 * Never exposes secret values or connection strings—only boolean readiness flags and actionable hints.
 */
export async function GET() {
  const precheck = diagnoseDatabaseIssue();
  const jwtConfigured = Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32);

  if (precheck) {
    return NextResponse.json(
      {
        ok: false,
        checks: {
          databaseUrlConfigured: Boolean(resolveDatabaseUrl()),
          jwtSecretConfigured: jwtConfigured,
          databaseConnected: false,
          tablesMigrated: false,
        },
        issue: precheck,
      },
      { status: 503 },
    );
  }

  try {
    const categoryCount = await db.category.count();
    return NextResponse.json({
      ok: jwtConfigured,
      checks: {
        databaseUrlConfigured: true,
        jwtSecretConfigured: jwtConfigured,
        databaseConnected: true,
        tablesMigrated: true,
        categoryCount,
      },
      issue: jwtConfigured
        ? null
        : {
            code: "JWT_SECRET_MISSING",
            title: "JWT_SECRET is missing or shorter than 32 characters",
            detail:
              "Add a JWT_SECRET of at least 32 characters in your hosting Environment Variables and redeploy so login and registration work.",
          },
    });
  } catch (err) {
    const issue = diagnoseDatabaseIssue(err) ?? {
      code: "DB_UNREACHABLE" as const,
      title: "Database connection check failed",
      detail: "Check your DATABASE_URL environment variable and redeploy.",
    };
    return NextResponse.json(
      {
        ok: false,
        checks: {
          databaseUrlConfigured: true,
          jwtSecretConfigured: jwtConfigured,
          databaseConnected: false,
          tablesMigrated: false,
        },
        issue,
      },
      { status: 503 },
    );
  }
}
