/**
 * Creates the synthetic demo world through the real services: real consent,
 * real workflow runs, real signatures. Safe to run again. Every record is marked
 * is_demo, and signed payloads carry "synthetic": true.
 */
import { getSigner } from "@/lib/crypto/issuer";
import { env } from "@/lib/env";
import { rpc, serviceClient } from "@/lib/supabase/server";
import * as cards from "@/services/cards/service";
import { DEMO_ACCOUNTS, DEMO_LINK_LABEL, DEMO_ORG_A, DEMO_ORG_B } from "@/services/demo-accounts";
import { claimsForSession } from "@/services/evidence/queries";
import { grantAccess } from "@/services/permissions/service";
import * as sessions from "@/services/sessions/service";
import { EVENT_TYPES } from "@/types/domain";
import { createUser, signInActor } from "./lib/actors";

async function main() {
  const password = env().DEMO_PASSWORD;
  if (env().DEMO_MODE !== "true" || !password) throw new Error("Set DEMO_MODE=true and DEMO_PASSWORD first. Do not seed demo data into a production project.");

  const signer = getSigner();
  await rpc("register_key", { p_actor: null, p_key: signer.keyId, p_public: signer.publicKey, p_issuer: env().ISSUER_NAME });

  const { count, error } = await serviceClient().from("profiles").select("id", { count: "exact", head: true }).eq("is_demo", true);
  if (error) throw new Error(error.message);
  if (count) {
    console.log(`Demo data already present (${count} accounts).`);
    return;
  }

  for (const a of Object.values(DEMO_ACCOUNTS)) {
    await createUser({ email: a.email, password, fullName: a.name, role: a.role, demo: true, orgId: "orgId" in a ? a.orgId : undefined });
  }

  const run = async (who: Awaited<ReturnType<typeof signInActor>>, ref: string) => {
    const row = (await sessions.listSessions(who)).find((s) => s.external_ref === ref)!;
    await sessions.processSession(who, row.id, "job_application", [...EVENT_TYPES]);
    return claimsForSession(who, row.id);
  };
  const sign = async (who: Awaited<ReturnType<typeof signInActor>>, claimId: string) => {
    const id = await cards.createCard(who, claimId, 365);
    await cards.approveVersion(who, id, 1, true);
    await cards.signVersion(who, id, 1);
    return id;
  };
  const byTitle = (list: Awaited<ReturnType<typeof run>>, t: string) => list.find((c) => c.title === t)!.id;

  // Case A: genuine work, signed and shared. Employer A may see identity, B may not.
  const a = await signInActor(DEMO_ACCOUNTS.genuine.email, password);
  await rpc("save_profile", {
    p_actor: a.id, p_headline: "Backend work, APIs and testing", p_locale: "en",
    p_identity: { full_name: DEMO_ACCOUNTS.genuine.name, phone: "+91 00000 00000", location: "Pune, India", college: "Example Institute of Technology" },
  });
  await sessions.importSessions(a, "synthetic");
  const claimsA = await run(a, "demo-genuine");
  const main = await sign(a, byTitle(claimsA, "API Debugging and Retry Handling"));
  await cards.setListing(a, main, true);
  await cards.createShareLink(a, main, DEMO_LINK_LABEL, null);
  await grantAccess(a, { cardId: main, orgId: DEMO_ORG_A, fields: ["full_name", "email"], expiresInDays: 90 });
  await grantAccess(a, { cardId: main, orgId: DEMO_ORG_B, fields: [], expiresInDays: 90 });
  const revoked = await sign(a, byTitle(claimsA, "Regression Testing"));
  await cards.createShareLink(a, revoked, DEMO_LINK_LABEL, null);
  await cards.revokeCard(a, revoked, "Example of a revoked card");

  // Case B: missing evidence. Also has one complete session, for card comparison.
  const b = await signInActor(DEMO_ACCOUNTS.missing.email, password);
  await sessions.importSessions(b, "synthetic");
  const claimsB = await run(b, "demo-missing");
  await cards.createShareLink(b, await cards.createCard(b, claimsB[0]!.id, 365), DEMO_LINK_LABEL, null);
  await cards.setListing(b, await sign(b, byTitle(await run(b, "demo-genuine"), "Problem Solving")), true);

  // Case C: suspicious pattern, waiting for a person.
  const c = await signInActor(DEMO_ACCOUNTS.suspicious.email, password);
  await sessions.importSessions(c, "synthetic");
  const claimsC = await run(c, "demo-suspicious");
  await cards.createShareLink(c, await cards.createCard(c, claimsC[0]!.id, 365), DEMO_LINK_LABEL, null);

  console.log("Demo data created. Password for every demo account is DEMO_PASSWORD in your env file.");
  for (const x of Object.values(DEMO_ACCOUNTS)) console.log(`  ${x.role.padEnd(10)} ${x.email}`);
}

main().then(() => process.exit(0), (e) => {
  console.error(e);
  process.exit(1);
});
