import { route } from "@/lib/api/handler";
import { appealSchema } from "@/lib/validation/schemas";
import { submitAppeal } from "@/services/reviews/service";

export const POST = route({ auth: "candidate", body: appealSchema }, ({ actor, body }) => submitAppeal(actor, body.caseId, body.reason));
