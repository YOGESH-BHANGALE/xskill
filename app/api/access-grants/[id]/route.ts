import { idParams, route } from "@/lib/api/handler";
import { revokeGrant } from "@/services/permissions/service";

export const DELETE = route({ auth: "candidate", params: idParams }, ({ actor, params }) => revokeGrant(actor, params.id));
