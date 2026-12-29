import { idParams, route } from "@/lib/api/handler";
import { contextSchema } from "@/lib/validation/schemas";
import { submitContext } from "@/services/evidence/queries";

export const POST = route({ auth: "candidate", params: idParams, body: contextSchema }, ({ actor, params, body }) =>
  submitContext(actor, params.id, body.declined ? null : body.body));
