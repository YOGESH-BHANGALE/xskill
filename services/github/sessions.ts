import type { RawSessionEvent } from "@/agents/types";
import type { SessionDescriptor } from "@/services/sessions/adapters/types";
import type { EventType } from "@/types/domain";
import type { GitHubClient, GitHubCommit, WorkflowRun } from "./client";

const MAX_REPOS = 8;
const MAX_COMMITS = 12;
const AT_ONCE = 3;
const MAX_LENGTH_MS = 14 * 86_400_000;
/** The one check a GitHub session is about. Kept generic: a real check name could point to a repository. */
export const CHECK_ID = "CI1";

export const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;
const REF = /^([A-Za-z0-9-]{1,39})\/([A-Za-z0-9._-]{1,100})\/(\d{1,15})\/(\d{1,15})\/(\d{1,15})$/;

export interface Chain {
  failures: WorkflowRun[];
  pass: WorkflowRun;
}

/** A few requests at a time. The first failure, such as a rate limit, stops the rest from being sent. */
async function inTurns<A, B>(items: A[], work: (item: A) => Promise<B>): Promise<B[]> {
  const out: B[] = [];
  for (let i = 0; i < items.length; i += AT_ONCE) out.push(...(await Promise.all(items.slice(i, i + AT_ONCE).map(work))));
  return out;
}

/** Finds each stretch where one check on one branch failed and then passed after new commits. */
export function findChains(runs: WorkflowRun[]): Chain[] {
  const groups = new Map<string, WorkflowRun[]>();
  for (const r of runs) {
    if (!["push", "pull_request"].includes(r.event) || !["success", "failure"].includes(r.conclusion ?? "")) continue;
    const key = `${r.workflow_id}:${r.head_branch}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  const chains: Chain[] = [];
  for (const group of groups.values()) {
    let failures: WorkflowRun[] = [];
    for (const r of group.sort((a, b) => Date.parse(a.run_started_at) - Date.parse(b.run_started_at) || a.id - b.id)) {
      if (r.conclusion === "failure") failures.push(r);
      else {
        const last = failures.at(-1);
        // The same commit passing on a second try is a flaky check, not a fix.
        const fixed = last && last.head_sha !== r.head_sha && Date.parse(r.updated_at) - Date.parse(failures[0]!.run_started_at) <= MAX_LENGTH_MS;
        if (fixed) chains.push({ failures, pass: r });
        failures = [];
      }
    }
  }
  return chains.sort((a, b) => Date.parse(b.pass.updated_at) - Date.parse(a.pass.updated_at));
}

export async function listGitHubSessions(client: GitHubClient, login: string): Promise<SessionDescriptor[]> {
  const repos = ((await client.repos(login)) ?? []).filter((r) => !r.fork && !r.private).slice(0, MAX_REPOS);
  const found = await inTurns(repos, async ({ name }) =>
    findChains(await client.runs(`${login}/${name}`, login)).slice(0, 5).map(({ failures, pass }): SessionDescriptor => ({
      ref: `${login}/${name}/${pass.workflow_id}/${failures[0]!.id}/${pass.id}`,
      title: `${name}: ${pass.name ?? "check"}`.slice(0, 120),
      taskSummary: "An automated check failed and later passed.",
      startedAt: failures[0]!.run_started_at,
      endedAt: pass.updated_at,
    })),
  );
  return found.flat().sort((a, b) => b.endedAt.localeCompare(a.endedAt)).slice(0, 20);
}

/** Decides from the path alone, which is then dropped. Documentation and images do not count as work on code. */
export function classify(path: string): "source" | "test" | "config" | null {
  if (/(^|\/)(tests?|__tests__|specs?|e2e)\/|[._-](test|spec)\.[^/]+$|(^|\/)test_[^/]+\.py$/i.test(path)) return "test";
  if (/\.(md|mdx|txt|rst|png|jpe?g|gif|svg|webp|ico|pdf)$|(^|\/)(LICENSE|CHANGELOG)/i.test(path)) return null;
  if (/\.(ya?ml|toml|ini|cfg|conf|json|lock)$|(^|\/)(Dockerfile|Makefile|\.[^/]+)$|(^|\/)\.github\//i.test(path)) return "config";
  return "source";
}

const LETTER: Partial<Record<EventType, string>> = { test_run: "T", code_edit: "E", version_commit: "C", session_marker: "S" };
type Draft = { at: string; type: EventType; data: Record<string, unknown> };
const ORDER: Partial<Record<EventType, number>> = { code_edit: 0, version_commit: 1, test_run: 2 };

function commitEvents(c: GitHubCommit): Draft[] {
  const at = c.commit.committer?.date;
  if (!at || !c.files) return [];
  const totals = new Map<string, { linesAdded: number; linesRemoved: number }>();
  for (const f of c.files) {
    const target = classify(f.filename);
    if (!target) continue;
    const t = totals.get(target) ?? { linesAdded: 0, linesRemoved: 0 };
    totals.set(target, { linesAdded: t.linesAdded + f.additions, linesRemoved: t.linesRemoved + f.deletions });
  }
  return [
    ...[...totals].map(([target, lines]): Draft => ({ at, type: "code_edit", data: { target, ...lines } })),
    { at, type: "version_commit", data: { filesChanged: c.files.length } },
  ];
}

/**
 * Turns one failing-to-passing stretch into events. Names, messages, paths,
 * commit hashes and run numbers are left behind: event IDs are plain counters,
 * because a hash or run number on a public card would identify the candidate.
 */
export async function fetchGitHubEvents(client: GitHubClient, login: string, ref: string, types: readonly EventType[]): Promise<RawSessionEvent[]> {
  const [, owner, name, workflowId, failId, passId] = REF.exec(ref) ?? [];
  // The reference names the owner. It has to be the account this candidate proved is theirs.
  if (!owner || owner.toLowerCase() !== login.toLowerCase()) return [];
  const repo = `${owner}/${name}`;
  const wanted = new Set(types);
  const [first, pass] = await Promise.all([client.run(repo, Number(failId)), client.run(repo, Number(passId))]);
  if (!first || !pass || String(pass.workflow_id) !== workflowId) return [];

  const between = (await client.runs(repo, login, `${first.run_started_at}..${pass.run_started_at}`)).filter((r) => r.workflow_id === pass.workflow_id && r.head_branch === pass.head_branch);
  const chain = findChains([...new Map([first, ...between, pass].map((r) => [r.id, r])).values()]).find((c) => c.pass.id === pass.id);
  if (!chain) return [];

  const drafts: Draft[] = [];
  if (wanted.has("test_run")) {
    for (const r of [...chain.failures, chain.pass]) {
      const durationMs = Date.parse(r.updated_at) - Date.parse(r.run_started_at);
      drafts.push({ at: r.updated_at, type: "test_run", data: { testId: CHECK_ID, result: r.conclusion === "success" ? "pass" : "fail", ...(durationMs >= 0 && durationMs <= 1_000_000 ? { durationMs } : {}) } });
    }
  }
  if (wanted.has("code_edit") || wanted.has("version_commit")) {
    const shas = [first.head_sha, ...(await client.commitsBetween(repo, first.head_sha, pass.head_sha)).filter((c) => c.author?.login?.toLowerCase() === login.toLowerCase()).map((c) => c.sha)];
    const commits = await inTurns([...new Set(shas)].slice(-MAX_COMMITS), (sha) => client.commit(repo, sha)); // the latest ones lead to the pass
    for (const c of commits) if (c && c.author?.login?.toLowerCase() === login.toLowerCase()) drafts.push(...commitEvents(c).filter((e) => wanted.has(e.type)));
  }
  drafts.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || ORDER[a.type]! - ORDER[b.type]!);
  if (wanted.has("session_marker") && drafts.length > 0) {
    drafts.unshift({ at: drafts[0]!.at, type: "session_marker", data: { marker: "start" } });
    drafts.push({ at: drafts.at(-1)!.at, type: "session_marker", data: { marker: "end" } });
  }
  // Counted per type, so an event keeps its ID when the candidate later agrees to more types.
  const counts: Partial<Record<EventType, number>> = {};
  return drafts.map(({ at, type, data }, i) => {
    const n = (counts[type] = (counts[type] ?? 0) + 1);
    return { id: `EVT-G-${LETTER[type] ?? "X"}${String(n).padStart(2, "0")}`, seq: i + 1, type, at, ...data };
  });
}
