import { idParams, route } from "@/lib/api/handler";
import { claimCase } from "@/services/reviews/service";

export const POST = route({ auth: "reviewer", params: idParams }, ({ actor, params }) => claimCase(actor, params.id));
