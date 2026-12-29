import { z } from "zod";
import { route } from "@/lib/api/handler";
import { listNotifications, markRead } from "@/services/notifications";

export const GET = route({ auth: "any" }, ({ actor }) => listNotifications(actor));
export const POST = route({ auth: "any", body: z.object({ id: z.uuid().nullable() }) }, ({ actor, body }) => markRead(actor, body.id));
