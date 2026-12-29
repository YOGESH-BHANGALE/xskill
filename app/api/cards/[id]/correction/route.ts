import { idParams, route } from "@/lib/api/handler";
import { correctionSchema } from "@/lib/validation/schemas";
import { requestCorrection } from "@/services/cards/service";

export const POST = route({ auth: "candidate", params: idParams, body: correctionSchema }, ({ actor, params, body }) => requestCorrection(actor, params.id, body.note));
