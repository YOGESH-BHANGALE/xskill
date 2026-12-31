/** Checks a hosted project against .env.deploy and registers the signing key. Safe to run again. */
import { createClient } from "@supabase/supabase-js";
import { getSigner } from "@/lib/crypto/issuer";
import { env } from "@/lib/env";
import { rpc, serviceClient } from "@/lib/supabase/server";

let failed = false;
const step = async (name: string, work: () => Promise<string | void>) => {
  try {
    console.log(`ok    ${name}${await work().then((d) => (d ? `: ${d}` : ""))}`);
  } catch (e) {
    failed = true;
    console.log(`FAIL  ${name}: ${e instanceof Error ? e.message : "unknown error"}`);
  }
};

/** The two Supabase keys look alike. Swapped, the secret one would be sent to every visitor. */
const isSecretKey = (key: string) => {
  if (key.startsWith("sb_secret_")) return true;
  try {
    return (JSON.parse(Buffer.from(key.split(".")[1] ?? "", "base64url").toString()) as { role?: string }).role === "service_role";
  } catch {
    return false;
  }
};

async function main() {
  await step("Settings are complete", async () => void env());
  if (failed) return;
  await step("Supabase keys are in the right places", async () => {
    if (isSecretKey(env().NEXT_PUBLIC_SUPABASE_ANON_KEY)) throw new Error("NEXT_PUBLIC_SUPABASE_ANON_KEY holds the secret service key, which visitors would receive. Put the public key there. If this was already deployed, replace the secret key in Supabase.");
    if (!isSecretKey(env().SUPABASE_SERVICE_ROLE_KEY)) throw new Error("SUPABASE_SERVICE_ROLE_KEY does not hold the secret service key.");
  });
  if (failed) return;
  await step("Settings suit production", async () => {
    if (env().DEMO_MODE === "true") throw new Error("DEMO_MODE must be false.");
    if (!env().NEXT_PUBLIC_SITE_URL.startsWith("https://") || env().NEXT_PUBLIC_SITE_URL.endsWith("/")) throw new Error("NEXT_PUBLIC_SITE_URL must start with https:// and have no slash at the end.");
  });
  await step("Migrations are applied", async () => {
    const { count, error } = await serviceClient().from("session_sources").select("id", { count: "exact", head: true });
    if (error || !count) throw new Error("The tables are missing. Run: npx supabase db push");
    const newest = await serviceClient().from("rejected_work").select("work_hash", { count: "exact", head: true });
    if (newest.error) throw new Error("The latest migration is missing. Run: npx supabase db push");
  });
  await step("Private tables are closed to visitors", async () => {
    const visitor = createClient(env().NEXT_PUBLIC_SUPABASE_URL, env().NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
    const open = await visitor.from("skill_categories").select("id").limit(1);
    if (open.error) throw new Error("The public key was refused.");
    for (const table of ["candidate_identities", "profiles", "session_events", "audit_logs", "connected_accounts", "workflow_threads", "rejected_work"]) {
      const { data } = await visitor.from(table).select("*").limit(1);
      if (data?.length) throw new Error(`${table} can be read without signing in.`);
    }
    const write = await visitor.rpc("register_key", { p_actor: null, p_key: "x", p_public: "x", p_issuer: "x" });
    if (!write.error) throw new Error("Server functions can be called without signing in.");
  });
  if (failed) return console.log("The signing key was not registered. Correct the points above and run this again.");
  await step("Signing key is registered", async () => {
    const signer = getSigner();
    await rpc("register_key", { p_actor: null, p_key: signer.keyId, p_public: signer.publicKey, p_issuer: env().ISSUER_NAME });
    return signer.keyId;
  });
}
void main().then(() => { process.exitCode = failed ? 1 : 0; });
