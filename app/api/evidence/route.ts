import { z } from "zod";
import { parse, route } from "@/lib/api/handler";
import { eventsForSession } from "@/services/evidence/queries";

export const GET = route({ auth: "candidate" }, ({ actor, request }) => {
  const { sessionId } = parse(z.object({ sessionId: z.uuid() }), Object.fromEntries(request.nextUrl.searchParams));
  return eventsForSession(actor, sessionId);
});
