import { route } from "@/lib/api/handler";
import { adminSchema } from "@/lib/validation/schemas";
import { runAdminAction } from "@/services/admin/service";

export const POST = route({ auth: "admin", body: adminSchema }, ({ actor, body }) => runAdminAction(actor, body));
