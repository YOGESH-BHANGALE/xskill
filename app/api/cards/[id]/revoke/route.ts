import { idParams, route } from "@/lib/api/handler";
import { revokeCardSchema } from "@/lib/validation/schemas";
import { revokeCard } from "@/services/cards/service";

export const POST = route({ auth: "candidate", params: idParams, body: revokeCardSchema }, ({ actor, params, body }) => revokeCard(actor, params.id, body.reason));
