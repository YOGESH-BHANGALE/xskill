import pg from "pg";
import { getSigner } from "@/lib/crypto/issuer";
import { rpc, serviceClient } from "@/lib/supabase/server";
import * as cards from "@/services/cards/service";
import { claimsForSession } from "@/services/evidence/queries";
import { importSessions, listSessions, processSession } from "@/services/sessions/service";
import { EVENT_TYPES } from "@/types/domain";
import type { Actor } from "@/lib/auth/session";
import { createUser, signInActor } from "../../scripts/lib/actors";

export const PASSWORD = "integration-test-pw";
let n = 0;
const unique = () => `${process.pid}-${Date.now()}-${n++}`;

export async function person(role: "candidate" | "recruiter" | "reviewer" | "admin", orgId?: string): Promise<Actor> {
  const email = `${role}-${unique()}@test.example`;
  await createUser({ email, password: PASSWORD, fullName: `Secret Name ${email}`, role, orgId });
  return signInActor(email, PASSWORD);
}
export async function employer(status: "verified" | "pending" = "verified") {
  const { data, error } = await serviceClient().from("employer_organisations").insert({ name: `Org ${unique()}`, status }).select("id").single();
  if (error) throw new Error(error.message);
  return { orgId: data.id as string, actor: await person("recruiter", data.id) };
}
export async function registerKey() {
  const s = getSigner();
  await rpc("register_key", { p_actor: null, p_key: s.keyId, p_public: s.publicKey, p_issuer: "Test Issuer" });
}
export async function processed(actor: Actor, ref: "demo-genuine" | "demo-missing" | "demo-suspicious") {
  await importSessions(actor, "synthetic");
  const session = (await listSessions(actor)).find((s) => s.external_ref === ref)!;
  await processSession(actor, session.id, "job_application", [...EVENT_TYPES]);
  return { sessionId: session.id, claims: await claimsForSession(actor, session.id) };
}
export async function signedCard(actor: Actor, listed = false) {
  const { claims, sessionId } = await processed(actor, "demo-genuine");
  const claim = claims.find((c) => c.title.startsWith("API"))!;
  const cardId = await cards.createCard(actor, claim.id, 365);
  await cards.approveVersion(actor, cardId, 1, true);
  await cards.signVersion(actor, cardId, 1);
  if (listed) await cards.setListing(actor, cardId, true);
  return { cardId, claimId: claim.id, sessionId };
}
/** Superuser connection, to act as someone who has broken into the database. */
export async function asDatabaseOwner<T>(work: (db: pg.Client) => Promise<T>): Promise<T> {
  const db = new pg.Client({ connectionString: "postgres://postgres:postgres@127.0.0.1:54422/postgres" });
  await db.connect();
  try {
    return await work(db);
  } finally {
    await db.end();
  }
}
