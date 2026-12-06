import { NextResponse, type NextRequest } from "next/server";
import { z, type ZodType } from "zod";
import { HttpError, type FieldErrors } from "@/lib/http-error";
import { diagnoseDatabaseIssue } from "@/lib/db";

/** Success envelope: `{ data }`. */
export function ok<T>(data: T, init?: ResponseInit): NextResponse {
  return NextResponse.json({ data }, init);
}

/** Error envelope: `{ error: { code, message, fieldErrors? } }`. */
export function errorResponse(
  status: number,
  code: string,
  message: string,
  extra?: { fieldErrors?: FieldErrors; headers?: Record<string, string> },
): NextResponse {
  return NextResponse.json(
    { error: { code, message, ...(extra?.fieldErrors ? { fieldErrors: extra.fieldErrors } : {}) } },
    { status, headers: extra?.headers },
  );
}

export function handleError(err: unknown): NextResponse {
  if (err instanceof HttpError) {
    return errorResponse(err.status, err.code, err.message, {
      fieldErrors: err.fieldErrors,
      headers: err.headers,
    });
  }
  if (err instanceof z.ZodError) {
    return errorResponse(422, "VALIDATION_FAILED", "Please fix the highlighted fields.", {
      fieldErrors: z.flattenError(err).fieldErrors as FieldErrors,
    });
  }
  const dbIssue = diagnoseDatabaseIssue(err);
  if (dbIssue) {
    return errorResponse(503, dbIssue.code, `${dbIssue.title}. ${dbIssue.detail}`);
  }
  // Unexpected: log server-side only. Never leak internals (or request bodies) to the client.
  console.error("[api] unhandled error:", err instanceof Error ? `${err.name}: ${err.message}` : "unknown");
  return errorResponse(500, "SERVER_ERROR", "Something went wrong on our side. Please try again.");
}

/**
 * CSRF defence in depth (on top of SameSite=Lax): browsers always send `Origin` on cross-site
 * state-changing requests. If it is present it must match our host.
 */
function assertSameOrigin(req: Request): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  const origin = req.headers.get("origin");
  if (!origin) return;
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  let originHost: string;
  try {
    originHost = new URL(origin).host;
  } catch {
    throw new HttpError(403, "BAD_ORIGIN", "Cross-site request blocked.");
  }
  if (host && originHost !== host) {
    throw new HttpError(403, "BAD_ORIGIN", "Cross-site request blocked.");
  }
}

/**
 * Wraps a route handler with uniform error handling, origin checks and JSON error envelopes.
 * Authorization is NOT done here: each handler calls requireAuth()/requireRole() itself so it is
 * visible (and testable) at the top of every route.
 */
export function route<Ctx = unknown>(
  handler: (req: NextRequest, ctx: Ctx) => Promise<Response>,
): (req: NextRequest, ctx: Ctx) => Promise<Response> {
  return async (req, ctx) => {
    try {
      assertSameOrigin(req);
      return await handler(req, ctx);
    } catch (err) {
      return handleError(err);
    }
  };
}

/** Parse + validate a JSON body with Zod. Unknown keys (e.g. a client-sent `role`) are stripped. */
export async function parseJson<S extends ZodType>(req: Request, schema: S): Promise<z.output<S>> {
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("application/json")) {
    throw new HttpError(415, "UNSUPPORTED_MEDIA_TYPE", "Send the request body as application/json.");
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    throw new HttpError(400, "INVALID_JSON", "The request body is not valid JSON.");
  }
  return schema.parse(body);
}

/** Validate query-string / route params. */
export function parseWith<S extends ZodType>(schema: S, input: unknown): z.output<S> {
  return schema.parse(input);
}
