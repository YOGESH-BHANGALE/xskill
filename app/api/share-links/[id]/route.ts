import { idParams, route } from "@/lib/api/handler";
import { revokeShareLink } from "@/services/cards/service";

export const DELETE = route({ auth: "candidate", params: idParams }, ({ actor, params }) => revokeShareLink(actor, params.id));
