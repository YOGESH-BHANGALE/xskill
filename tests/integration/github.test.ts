import { afterAll, beforeAll, expect, it } from "vitest";
import type { Actor } from "@/lib/auth/session";
import { rpc, serviceClient } from "@/lib/supabase/server";
import { claimsForSession } from "@/services/evidence/queries";
import { disconnect, finishConnection, getGitHubAccount, startConnection } from "@/services/github/connection";
import { importSessions, listSessions, processSession } from "@/services/sessions/service";
import { EVENT_TYPES } from "@/types/domain";
import { startFakeGitHub } from "../helpers/fake-github.mjs";
import { person } from "../helpers/world";

/** GitHub itself is replaced by a local stand-in with the same response shapes. */
let gitHub: Awaited<ReturnType<typeof startFakeGitHub>>;
let owner: Actor;
let other: Actor;
const publishGist = (text: string) => fetch(`${gitHub.url}/__gist`, { method: "POST", body: text });

beforeAll(async () => {
  gitHub = await startFakeGitHub();
  process.env.GITHUB_API_URL = gitHub.url;
  [owner, other] = await Promise.all([person("candidate"), person("candidate")]);
});
afterAll(() => gitHub.close());

it("connects an account only after its owner publishes the code", async () => {
  await expect(importSessions(owner, "github")).rejects.toThrow("Connect your GitHub account first.");
  const { code } = await startConnection(owner, "Octo-Dev");
  await expect(finishConnection(owner, "octo-dev")).rejects.toThrow("The code was not found yet.");
  await publishGist(code);
  await expect(finishConnection(other, "octo-dev")).rejects.toThrow("The code was not found yet."); // someone else's code does not help
  await finishConnection(owner, "octo-dev");
  expect((await getGitHubAccount(owner))?.login).toBe("octo-dev");
});

it("one account cannot support two candidates", async () => {
  await publishGist((await startConnection(other, "octo-dev")).code);
  await expect(finishConnection(other, "octo-dev")).rejects.toThrow("already connected to a different Xskill profile");
});

it("people see only their own connection and cannot write one", async () => {
  expect((await owner.db.from("connected_accounts").select("login")).data).toEqual([{ login: "octo-dev" }]);
  expect((await other.db.from("connected_accounts").select("login")).data).toEqual([]);
  const { error } = await other.db.from("connected_accounts").insert({ candidate_id: other.id, provider: "github", external_id: "1", login: "x" });
  expect(error?.code).toBe("42501");
  expect((await other.db.rpc("link_account", { p_actor: other.id, p_provider: "github", p_external: "1", p_login: "x" })).error).not.toBeNull();
});

it("a rate limit midway is reported plainly, stores nothing, and the session can be tried again", async () => {
  await importSessions(owner, "github");
  const id = (await listSessions(owner))[0]!.id;
  gitHub.state.limited = true;
  await expect(processSession(owner, id, "job_application", [...EVENT_TYPES])).rejects.toThrow("GitHub is limiting requests right now. Try again later.");
  gitHub.state.limited = false;
  expect((await listSessions(owner))[0]!.status).toBe("failed");
  for (const table of ["session_events", "skill_claims", "workflow_runs"]) {
    const { count } = await serviceClient().from(table).select("*", { count: "exact", head: true }).eq("session_id", id);
    expect(count, table).toBe(0);
  }
});

it("turns a failed and fixed check into a supported claim without storing names, files or messages", async () => {
  await importSessions(owner, "github");
  const [session] = await listSessions(owner);
  expect(session!.source_id).toBe("github");
  await processSession(owner, session!.id, "job_application", [...EVENT_TYPES]);
  const claims = await claimsForSession(owner, session!.id);
  expect(claims.map((c) => [c.title, c.outcome])).toEqual([["Resolving a Failing Check", "supported"]]);
  const { data: events } = await serviceClient().from("session_events").select("*").eq("session_id", session!.id);
  expect(events!.length).toBeGreaterThan(3);
  expect(JSON.stringify([events, claims])).not.toMatch(/octo-dev|someone-else|Real Name|private message|Secret Workflow|pay\.ts|shop|[ab]{40}/);
});

it("disconnecting and erasing the account remove the connection", async () => {
  await disconnect(owner);
  expect(await getGitHubAccount(owner)).toBeNull();
  await expect(disconnect(owner)).rejects.toThrow("No connected account was found.");
  await finishConnection(owner, "octo-dev");
  await rpc("erase_account", { p_actor: owner.id });
  const { count } = await serviceClient().from("connected_accounts").select("*", { count: "exact", head: true }).eq("candidate_id", owner.id);
  expect(count).toBe(0);
});
