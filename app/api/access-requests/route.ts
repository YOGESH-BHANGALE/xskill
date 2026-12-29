import { route } from "@/lib/api/handler";
import { accessRequestSchema } from "@/lib/validation/schemas";
import { listOutgoingRequests, requestAccess } from "@/services/permissions/service";

export const GET = route({ auth: "recruiter" }, ({ actor }) => listOutgoingRequests(actor));
export const POST = route({ auth: "recruiter", body: accessRequestSchema, limit: { name: "access-request", max: 20, windowSeconds: 3600 } }, async ({ actor, body }) => ({ id: await requestAccess(actor, body) }));
