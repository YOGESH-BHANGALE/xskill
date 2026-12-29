import { idParams, route } from "@/lib/api/handler";
import { signSchema } from "@/lib/validation/schemas";
import { signVersion } from "@/services/cards/service";

export const POST = route({ auth: "candidate", params: idParams, body: signSchema, limit: { name: "sign", max: 30, windowSeconds: 600 } }, ({ actor, params, body }) =>
  signVersion(actor, params.id, body.version));
