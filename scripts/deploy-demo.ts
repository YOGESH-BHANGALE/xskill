/**
 * Adds one invented candidate to the hosted database: npm run deploy:demo
 * Only a candidate, marked is_demo. In a terminal it asks for a password to set;
 * otherwise the account has none, so nobody can sign in to it.
 */
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import { serviceClient } from "@/lib/supabase/server";
import { DEMO_ACCOUNTS } from "@/services/demo-accounts";
import { createUser } from "./lib/actors";

/** Reads a line without showing it. */
function askHidden(question: string) {
  process.stdout.write(question);
  const rl = createInterface({ input: process.stdin, output: new Writable({ write: (_c, _e, done) => done() }), terminal: true });
  return new Promise<string>((resolve) => rl.question("", (answer) => { rl.close(); process.stdout.write("\n"); resolve(answer); }));
}

async function main() {
  const { email, name } = DEMO_ACCOUNTS.genuine;
  const { data, error } = await serviceClient().from("candidate_identities").select("user_id").eq("email", email).maybeSingle();
  if (error) throw new Error(error.message);
  const id = (data?.user_id as string | undefined) ?? (await createUser({ email, fullName: name, role: "candidate", demo: true }));
  console.log(`${data ? "Already there" : "Created"}: ${email} (candidate, demo)`);
  if (!process.stdin.isTTY) return;
  const password = await askHidden("Choose a password, at least 10 characters (it is not shown): ");
  if (password.length < 10) throw new Error("Too short. Nothing was changed.");
  const set = await serviceClient().auth.admin.updateUserById(id, { password });
  if (set.error) throw new Error(set.error.message);
  console.log("Password set.");
}
main().then(() => process.exit(0), (e) => {
  console.error(e.message);
  process.exit(1);
});
