/** Browser helper for this app's own endpoints. */
export class ApiError extends Error {
  constructor(message: string, readonly code: string, readonly fields: Record<string, string[]> = {}) {
    super(message);
  }
}
export async function api<T = unknown>(path: string, init: { method?: "GET" | "POST" | "DELETE"; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: init.method ?? (init.body === undefined ? "GET" : "POST"),
      headers: init.body === undefined ? undefined : { "content-type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError("Could not reach the server. Check your connection and try again.", "network");
  }
  const json = await res.json().catch(() => null);
  if (!json?.ok) throw new ApiError(json?.error?.message ?? "Something went wrong. Try again.", json?.error?.code ?? "unknown", json?.error?.fields);
  return json.data as T;
}
