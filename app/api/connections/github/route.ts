import { z } from "zod";
import { route } from "@/lib/api/handler";
import { disconnect, finishConnection, startConnection } from "@/services/github/connection";
import { LOGIN } from "@/services/github/sessions";

const login = z.string().trim().regex(LOGIN, "Enter a GitHub username, without the @ sign.");
export const POST = route({ auth: "candidate", body: z.object({ login, step: z.enum(["start", "verify"]) }) }, ({ actor, body }) =>
  body.step === "start" ? startConnection(actor, body.login) : finishConnection(actor, body.login));
export const DELETE = route({ auth: "candidate" }, ({ actor }) => disconnect(actor));
