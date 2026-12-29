import { idParams, route } from "@/lib/api/handler";
import { decisionSchema } from "@/lib/validation/schemas";
import { recordDecision } from "@/services/reviews/service";

export const POST = route({ auth: "reviewer", params: idParams, body: decisionSchema }, ({ actor, params, body }) => recordDecision(actor, params.id, body));
