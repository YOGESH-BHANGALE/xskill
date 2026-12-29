import { idParams, route } from "@/lib/api/handler";
import { forbidden } from "@/lib/errors";
import { getAuthorisedIdentity } from "@/services/permissions/service";

/** POST, because every successful view is recorded for the candidate. */
export const POST = route({ auth: "recruiter", params: idParams }, async ({ actor, params }) => {
  const identity = await getAuthorisedIdentity(actor.id, params.id);
  if (!identity) throw forbidden("Your organisation has no access to identity details for this card.");
  return identity;
});
