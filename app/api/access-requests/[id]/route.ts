import { idParams, route } from "@/lib/api/handler";
import { respondSchema } from "@/lib/validation/schemas";
import { respondToRequest } from "@/services/permissions/service";

export const POST = route({ auth: "candidate", params: idParams, body: respondSchema }, ({ actor, params, body }) => respondToRequest(actor, params.id, body));
