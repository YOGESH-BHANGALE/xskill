/** Errors that are safe to show to a user. Anything else is reported as a generic 500. */
export class AppError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const unauthenticated = () => new AppError(401, "unauthenticated", "Sign in to continue.");
export const forbidden = (m = "You do not have permission to do this.") => new AppError(403, "forbidden", m);
export const notFound = (m = "Not found.") => new AppError(404, "not_found", m);
export const conflict = (m: string) => new AppError(409, "conflict", m);
export const invalid = (m: string, fields?: Record<string, string[]>) => new AppError(422, "invalid", m, fields);

interface DbError {
  code?: string;
  message: string;
}

/** Maps the XS4xx codes raised in SQL. Other database errors are logged, never echoed. */
export function fromDbError(error: DbError): Error {
  switch (error.code) {
    case "XS403":
      return forbidden(error.message);
    case "XS404":
      return notFound(error.message);
    case "XS409":
      return conflict(error.message);
    case "XS422":
      return invalid(error.message);
    case "23514":
      return invalid("One of the values is not allowed.");
    default:
      return new Error(`Database error ${error.code ?? "unknown"}: ${error.message}`);
  }
}

/** Unwraps one page of a counted list. A page past the end is an empty page, not a failure. */
export function paged<T>(r: { data: unknown; error: DbError | null; count: number | null }): { list: T[]; total: number } {
  if (r.error?.code === "PGRST103") return { list: [], total: 0 };
  if (r.error) throw fromDbError(r.error);
  return { list: r.data as T[], total: r.count ?? 0 };
}

/** Unwraps a Supabase result with an explicit row type. */
export async function rows<T>(query: PromiseLike<{ data: unknown; error: DbError | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw fromDbError(error);
  return data as T;
}
