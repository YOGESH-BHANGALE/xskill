import { route } from "@/lib/api/handler";
import { createCardSchema } from "@/lib/validation/schemas";
import { createCard, listCards } from "@/services/cards/service";

export const GET = route({ auth: "candidate" }, ({ actor }) => listCards(actor));
export const POST = route({ auth: "candidate", body: createCardSchema }, async ({ actor, body }) => ({ id: await createCard(actor, body.claimId, body.expiresInDays) }));
