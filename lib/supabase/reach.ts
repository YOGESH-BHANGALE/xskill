import { isAuthRetryableFetchError } from "@supabase/supabase-js";

const TIMEOUT_MS = 15_000;

/** Without a limit, a database that hangs would hold the page until the host stops it. */
export const fetchWithTimeout: typeof fetch = (input, init) =>
  fetch(input, { ...init, signal: AbortSignal.any([AbortSignal.timeout(TIMEOUT_MS), ...(init?.signal ? [init.signal] : [])]) });

/** True when the sign-in service is down, slow or busy, so that nobody is told their password is wrong. */
export const isOutage = (error: { status?: number } | null): boolean => !!error && (isAuthRetryableFetchError(error) || error.status === 429 || (error.status ?? 0) >= 500);
