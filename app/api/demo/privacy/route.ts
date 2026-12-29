import { route } from "@/lib/api/handler";
import { compareEmployerViews } from "@/services/demo";

export const POST = route({ auth: "public", limit: { name: "demo-privacy", max: 10, windowSeconds: 60 } }, compareEmployerViews);
