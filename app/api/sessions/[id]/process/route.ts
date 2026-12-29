import { idParams, route } from "@/lib/api/handler";
import { consentSchema } from "@/lib/validation/schemas";
import { declineConsent, processSession } from "@/services/sessions/service";

export const maxDuration = 60;
export const POST = route(
  { auth: "candidate", params: idParams, body: consentSchema, limit: { name: "process", max: 20, windowSeconds: 600 } },
  async ({ actor, params, body }) => {
    if (!body.granted) {
      await declineConsent(actor, params.id);
      return { claims: [] };
    }
    return processSession(actor, params.id, body.purpose, body.eventTypes);
  },
);
