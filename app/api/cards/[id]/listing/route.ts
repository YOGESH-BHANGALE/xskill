import { idParams, route } from "@/lib/api/handler";
import { listingSchema } from "@/lib/validation/schemas";
import { setListing } from "@/services/cards/service";

export const POST = route({ auth: "candidate", params: idParams, body: listingSchema }, ({ actor, params, body }) => setListing(actor, params.id, body.listed));
