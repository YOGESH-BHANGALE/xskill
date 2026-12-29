import { idParams, route } from "@/lib/api/handler";
import { getCard } from "@/services/cards/service";

export const GET = route({ auth: "candidate", params: idParams }, ({ actor, params }) => getCard(actor, params.id));
