import { idParams, route } from "@/lib/api/handler";
import { shareSchema } from "@/lib/validation/schemas";
import { createShareLink } from "@/services/cards/service";

export const POST = route({ auth: "candidate", params: idParams, body: shareSchema, limit: { name: "share", max: 30, windowSeconds: 600 } }, ({ actor, params, body }) =>
  createShareLink(actor, params.id, body.label, body.expiresInDays));
