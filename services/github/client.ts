import { z } from "zod";
import { AppError } from "@/lib/errors";

const run = z.object({
  id: z.number(), name: z.string().nullable(), head_branch: z.string().nullable(), head_sha: z.string(), workflow_id: z.number(),
  event: z.string(), conclusion: z.string().nullable(), run_started_at: z.string(), updated_at: z.string(),
});
export type WorkflowRun = z.infer<typeof run>;
const commit = z.object({
  sha: z.string(),
  author: z.looseObject({ login: z.string().optional() }).nullable(),
  commit: z.object({ committer: z.object({ date: z.string() }).nullable() }),
  files: z.array(z.object({ filename: z.string(), additions: z.number(), deletions: z.number() })).optional(),
});
export type GitHubCommit = z.infer<typeof commit>;

/** Reads public GitHub data. It never needs or asks for the candidate's GitHub password or token. */
export class GitHubClient {
  /** One limit for all requests of a run, so that a slow GitHub ends in a message and not in a cut-off run. */
  private readonly deadline = AbortSignal.timeout(25_000);
  constructor(private readonly baseUrl: string, private readonly token?: string) {}

  private async get<T>(path: string, schema: z.ZodType<T>): Promise<T | null> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}${path}`, {
        headers: { accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "xskill", ...(this.token ? { authorization: `Bearer ${this.token}` } : {}) },
        signal: AbortSignal.any([this.deadline, AbortSignal.timeout(15_000)]), cache: "no-store",
      });
    } catch {
      throw new AppError(502, "github_unreachable", "GitHub could not be reached. Try again in a moment.");
    }
    if (res.status === 404 || res.status === 422) return null;
    if (res.status === 403 || res.status === 429) throw new AppError(503, "github_busy", "GitHub is limiting requests right now. Try again later.");
    if (!res.ok) throw new AppError(502, "github_error", "GitHub returned an error. Try again in a moment.");
    const parsed = schema.safeParse(await res.json());
    if (!parsed.success) throw new AppError(502, "github_format", "GitHub sent an answer Xskill does not understand.");
    return parsed.data;
  }

  user = (login: string) => this.get(`/users/${login}`, z.object({ id: z.number(), login: z.string(), type: z.string() }));
  gists = (login: string) => this.get(`/users/${login}/gists?per_page=30`, z.array(z.object({ description: z.string().nullable(), files: z.record(z.string(), z.unknown()) })));
  repos = (login: string) => this.get(`/users/${login}/repos?type=owner&sort=pushed&per_page=20`, z.array(z.object({ name: z.string(), fork: z.boolean(), private: z.boolean() })));
  run = (repo: string, id: number) => this.get(`/repos/${repo}/actions/runs/${id}`, run);
  async runs(repo: string, actor: string, created?: string): Promise<WorkflowRun[]> {
    const range = created ? `&created=${encodeURIComponent(created)}` : "";
    return (await this.get(`/repos/${repo}/actions/runs?actor=${actor}&status=completed&per_page=100${range}`, z.object({ workflow_runs: z.array(run) })))?.workflow_runs ?? [];
  }
  commit = (repo: string, sha: string) => this.get(`/repos/${repo}/commits/${sha}`, commit);
  async commitsBetween(repo: string, base: string, head: string): Promise<GitHubCommit[]> {
    return (await this.get(`/repos/${repo}/compare/${base}...${head}`, z.object({ commits: z.array(commit) })))?.commits ?? [];
  }
}
