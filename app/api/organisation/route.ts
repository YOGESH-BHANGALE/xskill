import { route } from "@/lib/api/handler";
import { rpc } from "@/lib/supabase/server";
import { organisationSchema } from "@/lib/validation/schemas";

export const POST = route({ auth: "recruiter", body: organisationSchema }, ({ actor, body }) =>
  rpc("save_organisation", { p_actor: actor.id, p_name: body.name, p_website: body.website, p_industry: body.industry, p_description: body.description }));
