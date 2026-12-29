import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { localEngine } from "@/agents/workflow";
import { GitHubClient } from "@/services/github/client";
import { CHECK_ID, classify, fetchGitHubEvents, findChains, listGitHubSessions, LOGIN } from "@/services/github/sessions";
import { EVENT_TYPES } from "@/types/domain";
import { startFakeGitHub } from "../helpers/fake-github.mjs";

let fake: Awaited<ReturnType<typeof startFakeGitHub>>;
let client: GitHubClient;
beforeAll(async () => { fake = await startFakeGitHub(); client = new GitHubClient(fake.url); });
afterAll(() => fake.close());
const task = { issueCode: "failing_check", targetTestId: CHECK_ID };
const REF = "octo-dev/shop/77/101/103";

describe("GitHub sessions", () => {
  it("offers a failing stretch that was fixed, and not a check that passed on retry", async () => {
    const list = await listGitHubSessions(client, "octo-dev");
    expect(list.map((s) => s.ref)).toEqual([REF]);
  });
  it("leaves out names, messages, paths, hashes and run numbers", async () => {
    const text = JSON.stringify(await fetchGitHubEvents(client, "octo-dev", REF, EVENT_TYPES));
    expect(text).not.toMatch(/Real Name|private message|src\/|\.ts|aaaa|bbbb|cccc|"10[1-5]"|Secret Workflow|shop|octo/);
  });
  it("counts only commits by the connected account", async () => {
    const events = await fetchGitHubEvents(client, "octo-dev", REF, EVENT_TYPES);
    expect(events.filter((e) => e.type === "version_commit")).toHaveLength(3);
    expect(events.some((e) => e.linesAdded === 99)).toBe(false);
  });
  it("fetches only the agreed event types", async () => {
    const events = await fetchGitHubEvents(client, "octo-dev", REF, ["test_run"]);
    expect(new Set(events.map((e) => e.type))).toEqual(new Set(["test_run"]));
  });
  it("supports the claim when a change turned the check from failing to passing", async () => {
    const rawEvents = await fetchGitHubEvents(client, "octo-dev", REF, EVENT_TYPES);
    const { claims } = await localEngine.run({ rawEvents, task, consentedTypes: EVENT_TYPES, provider: null });
    // One claim only: a test file changed too, but a whole check passing does not show that test mattered.
    expect(claims).toHaveLength(1);
    expect(claims[0]).toMatchObject({ title: "Resolving a Failing Check", outcome: "supported" });
  });
  it("asks for context when edits were not shared", async () => {
    const rawEvents = await fetchGitHubEvents(client, "octo-dev", REF, ["test_run"]);
    const { claims } = await localEngine.run({ rawEvents, task, consentedTypes: ["test_run"], provider: null });
    expect(claims[0]!.outcome).toBe("needs_context");
  });
  it("returns nothing for another person's repository or a made-up reference", async () => {
    expect(await fetchGitHubEvents(client, "someone-else", REF, EVENT_TYPES)).toEqual([]);
    expect(await fetchGitHubEvents(client, "octo-dev", "octo-dev/../users/77/1/2", EVENT_TYPES)).toEqual([]);
    expect(await fetchGitHubEvents(client, "octo-dev", "octo-dev/shop/77/999/103", EVENT_TYPES)).toEqual([]);
  });
  it("needs context when only a test file changed after the failure", async () => {
    const rawEvents = (await fetchGitHubEvents(client, "octo-dev", REF, EVENT_TYPES)).map((e) => (e.type === "code_edit" ? { ...e, target: "test" } : e));
    const { claims } = await localEngine.run({ rawEvents, task, consentedTypes: EVENT_TYPES, provider: null });
    expect(claims.map((c) => c.outcome)).toEqual(["needs_context"]); // changing the test is not evidence of fixing the code
  });
  it("reports a rate limit plainly", async () => {
    await expect(client.user("busy-dev")).rejects.toMatchObject({ code: "github_busy" });
  });
  it("accepts real usernames only", () => {
    for (const ok of ["a", "octo-dev", "A1"]) expect(LOGIN.test(ok)).toBe(true);
    for (const bad of ["", "-a", "a-", "a/b", "../x", "a b", "a".repeat(40), "a?x=1"]) expect(LOGIN.test(bad)).toBe(false);
  });
  it("sorts files into source, test and config, and ignores documents", () => {
    expect([classify("src/a.ts"), classify("tests/a.ts"), classify("a.spec.ts"), classify("pkg/test_x.py"), classify("package.json"), classify(".github/workflows/ci.yml"), classify("README.md")])
      .toEqual(["source", "test", "test", "test", "config", "config", null]);
  });
  it("does not join runs from different branches", () => {
    const r = (id: number, conclusion: string, branch: string) => ({ id, name: "x", head_branch: branch, head_sha: String(id), workflow_id: 1, event: "push", conclusion, run_started_at: `2026-01-01T0${id}:00:00Z`, updated_at: `2026-01-01T0${id}:05:00Z` });
    expect(findChains([r(1, "failure", "a"), r(2, "success", "b")])).toEqual([]);
  });
});
