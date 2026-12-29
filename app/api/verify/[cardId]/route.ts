import { z } from "zod";
import { route } from "@/lib/api/handler";
import { notFound } from "@/lib/errors";
import { verifyCard } from "@/services/verification/service";

export const GET = route(
  { auth: "public", params: z.object({ cardId: z.uuid() }), limit: { name: "verify", max: 60, windowSeconds: 60 } },
  async ({ request, actor, params }) => {
    const result = await verifyCard({ cardId: params.cardId, token: request.nextUrl.searchParams.get("t"), viewerId: actor?.id ?? null });
    if (!result) throw notFound("No card is available at this address.");
    return result;
  },
);
