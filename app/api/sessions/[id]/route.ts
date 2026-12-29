import { idParams, route } from "@/lib/api/handler";
import { deleteSession, getSession } from "@/services/sessions/service";

export const GET = route({ auth: "candidate", params: idParams }, ({ actor, params }) => getSession(actor, params.id));
export const DELETE = route({ auth: "candidate", params: idParams }, ({ actor, params }) => deleteSession(actor, params.id));
