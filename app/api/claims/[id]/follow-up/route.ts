import { idParams, route } from "@/lib/api/handler";
import { fetchMissingItem } from "@/services/sessions/service";

export const maxDuration = 60;
export const POST = route({ auth: "candidate", params: idParams, limit: { name: "process", max: 20, windowSeconds: 600 } }, ({ actor, params }) => fetchMissingItem(actor, params.id));
