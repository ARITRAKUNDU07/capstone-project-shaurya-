/** Browser-side helper that talks to our JSON API and normalises every failure mode. */
export type ApiFailure = {
  status: number; // 0 = network failure
  code: string;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiFailure };

export async function apiRequest<T>(url: string, init?: { method?: string; body?: unknown }): Promise<ApiResult<T>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: init?.method ?? (init?.body === undefined ? "GET" : "POST"),
      headers: init?.body === undefined ? undefined : { "Content-Type": "application/json" },
      body: init?.body === undefined ? undefined : JSON.stringify(init.body),
      credentials: "same-origin",
    });
  } catch {
    return {
      ok: false,
      error: { status: 0, code: "NETWORK", message: "Could not reach the server. Check your connection and try again." },
    };
  }

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    // non-JSON body (e.g. a proxy error page)
  }

  if (res.ok) {
    return { ok: true, data: (payload as { data: T }).data };
  }

  const err = (payload as { error?: Partial<ApiFailure> } | null)?.error;
  return {
    ok: false,
    error: {
      status: res.status,
      code: err?.code ?? "SERVER_ERROR",
      message: err?.message ?? "Something went wrong on our side. Please try again.",
      fieldErrors: err?.fieldErrors,
    },
  };
}

/** Collapse Zod / API field errors to the first message per field. */
export function firstErrors(fieldErrors: Record<string, string[] | undefined> | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!fieldErrors) return out;
  for (const [key, messages] of Object.entries(fieldErrors)) {
    const first = messages?.[0];
    if (first) out[key] = first;
  }
  return out;
}
