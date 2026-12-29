import { route } from "@/lib/api/handler";
import { searchSchema } from "@/lib/validation/schemas";
import { searchCards } from "@/services/permissions/service";

export const GET = route({ auth: "recruiter", limit: { name: "search", max: 120, windowSeconds: 60 } }, ({ actor, request }) =>
  searchCards(actor, searchSchema.parse(Object.fromEntries(request.nextUrl.searchParams))));
