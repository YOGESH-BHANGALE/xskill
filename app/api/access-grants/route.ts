import { route } from "@/lib/api/handler";
import { grantSchema } from "@/lib/validation/schemas";
import { grantAccess, listGrants } from "@/services/permissions/service";

export const GET = route({ auth: "candidate" }, ({ actor }) => listGrants(actor));
export const POST = route({ auth: "candidate", body: grantSchema }, async ({ actor, body }) => ({ id: await grantAccess(actor, body) }));
