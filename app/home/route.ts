import { redirect } from "next/navigation";
import { getActor, homeFor } from "@/lib/auth/session";

/** Sends a signed-in person to their own area. */
export async function GET() {
  const actor = await getActor();
  redirect(actor ? homeFor(actor) : "/login");
}
