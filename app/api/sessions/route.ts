import { z } from "zod";
import { route } from "@/lib/api/handler";
import { importSessions, listSessions } from "@/services/sessions/service";

export const GET = route({ auth: "candidate" }, ({ actor }) => listSessions(actor));
export const POST = route({ auth: "candidate", body: z.object({ sourceId: z.string().max(40) }), limit: { name: "import", max: 15, windowSeconds: 600 } }, ({ actor, body }) => importSessions(actor, body.sourceId));
