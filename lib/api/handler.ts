import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getActor, type Actor } from "@/lib/auth/session";
import { AppError, forbidden, invalid, unauthenticated } from "@/lib/errors";
import { clientKey, rateLimit } from "@/lib/security/rate-limit";
import type { Role } from "@/types/domain";

export type ApiResponse<T> = { ok: true; data: T } | { ok: false; error: { code: string; message: string; fields?: Record<string, string[]> } };

interface Options<B, P> {
  /** Required role, "any" for any signed-in user, or "public". */
  auth: Role | "any" | "public";
  body?: z.ZodType<B>;
  params?: z.ZodType<P>;
  limit?: { name: string; max: number; windowSeconds: number };
}
interface Context<B, P> {
  request: NextRequest;
  actor: Actor;
  body: B;
  params: P;
}

const MAX_BODY = 64 * 1024;
const uuidParams = z.object({ id: z.uuid() });
export const idParams = uuidParams;

/**
 * One wrapper for every endpoint: origin check, authentication, role check, rate
 * limit, validation and error mapping happen here, in this order.
 */
export function route<B = undefined, P = undefined>(options: Options<B, P>, handler: (ctx: Context<B, P>) => Promise<unknown>) {
  return async (request: NextRequest, { params }: { params: Promise<Record<string, string>> }): Promise<NextResponse> => {
    try {
      if (request.method !== "GET" && request.method !== "HEAD") assertSameOrigin(request);
      const actor = await getActor();
      if (options.auth !== "public") {
        if (!actor) throw unauthenticated();
        if (options.auth !== "any" && !actor.roles.includes(options.auth)) throw forbidden();
      }
      if (options.limit) await rateLimit(options.limit.name, actor?.id ?? clientKey(request.headers), options.limit.max, options.limit.windowSeconds);
      const parsedParams = options.params ? parse(options.params, await params) : (undefined as P);
      const body = options.body ? parse(options.body, await readJson(request)) : (undefined as B);
      // `actor` is only null on public endpoints, which look it up themselves if they care.
      const data = await handler({ request, actor: actor as Actor, body, params: parsedParams });
      return NextResponse.json({ ok: true, data: data ?? null }, { headers: { "cache-control": "no-store" } });
    } catch (e) {
      return errorResponse(e);
    }
  };
}

function assertSameOrigin(request: NextRequest) {
  // SameSite=Lax already blocks cross-site cookies on writes; this also covers sibling subdomains.
  const origin = request.headers.get("origin");
  if (origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get("host"))) throw forbidden("Cross-origin request refused.");
}

async function readJson(request: NextRequest): Promise<unknown> {
  const text = await request.text();
  if (text.length > MAX_BODY) throw new AppError(413, "too_large", "The request is too large.");
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    throw invalid("The request body is not valid JSON.");
  }
}

export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const fields: Record<string, string[]> = {};
  for (const issue of result.error.issues) (fields[issue.path.join(".") || "_"] ??= []).push(issue.message);
  throw invalid("Check the highlighted fields.", fields);
}

export function errorResponse(e: unknown): NextResponse {
  if (e instanceof AppError) {
    return NextResponse.json({ ok: false, error: { code: e.code, message: e.message, fields: e.fields } }, { status: e.status, headers: { "cache-control": "no-store" } });
  }
  console.error("[api]", e);
  return NextResponse.json({ ok: false, error: { code: "internal", message: "Something went wrong on our side. Try again." } }, { status: 500, headers: { "cache-control": "no-store" } });
}
