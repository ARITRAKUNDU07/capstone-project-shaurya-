/**
 * An error that is safe to show to the client. Anything that is NOT an HttpError is treated as an
 * unexpected failure and is reported as a generic 500 (details are logged server-side only).
 */
export type FieldErrors = Record<string, string[]>;

export class HttpError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: FieldErrors;
  readonly headers?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    options?: { fieldErrors?: FieldErrors; headers?: Record<string, string> },
  ) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
    this.fieldErrors = options?.fieldErrors;
    this.headers = options?.headers;
  }
}

export const Errors = {
  unauthenticated: () => new HttpError(401, "UNAUTHENTICATED", "Please log in to continue."),
  sessionExpired: () => new HttpError(401, "SESSION_EXPIRED", "Your session has expired. Please log in again."),
  forbidden: () => new HttpError(403, "FORBIDDEN", "You do not have permission to do that."),
  notFound: (what = "Resource") => new HttpError(404, "NOT_FOUND", `${what} not found.`),
  conflict: (code: string, message: string) => new HttpError(409, code, message),
  badRequest: (code: string, message: string) => new HttpError(400, code, message),
};
