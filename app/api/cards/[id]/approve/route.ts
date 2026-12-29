import { idParams, route } from "@/lib/api/handler";
import { approveSchema } from "@/lib/validation/schemas";
import { approveVersion } from "@/services/cards/service";

export const POST = route({ auth: "candidate", params: idParams, body: approveSchema }, ({ actor, params, body }) => approveVersion(actor, params.id, body.version, body.approve));
