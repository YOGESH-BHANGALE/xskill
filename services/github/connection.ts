import "server-only";
import { createHmac } from "node:crypto";
import type { Actor } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { conflict, notFound, rows } from "@/lib/errors";
import { rateLimit } from "@/lib/security/rate-limit";
import { rpc, serviceClient } from "@/lib/supabase/server";
import { GitHubClient } from "./client";

export const gitHubClient = () => new GitHubClient(env().GITHUB_API_URL, env().GITHUB_TOKEN);

export interface ConnectedAccount { login: string; verified_at: string }
export const getGitHubAccount = (actor: Actor) =>
  rows<ConnectedAccount | null>(actor.db.from("connected_accounts").select("login, verified_at").eq("candidate_id", actor.id).eq("provider", "github").maybeSingle());

/** For the session adapter, which knows the candidate only by ID. */
export async function gitHubLoginFor(candidateId: string): Promise<string> {
  const account = await rows<{ login: string } | null>(serviceClient().from("connected_accounts").select("login").eq("candidate_id", candidateId).eq("provider", "github").maybeSingle());
  if (!account) throw conflict("Connect your GitHub account first.");
  return account.login;
}

/** Derived, so nothing needs storing: only this person, claiming this login, gets this code. */
export const proofCode = (actorId: string, login: string) =>
  `xskill-${createHmac("sha256", env().SHARE_LINK_SECRET).update(`github:${actorId}:${login.toLowerCase()}`).digest("hex").slice(0, 24)}`;

async function findUser(actor: Actor, login: string) {
  await rateLimit("github-connect", actor.id, 20, 3600);
  const user = await gitHubClient().user(login);
  if (!user || user.type !== "User") throw notFound("No personal GitHub account has that username.");
  return user;
}

export async function startConnection(actor: Actor, login: string) {
  const user = await findUser(actor, login);
  return { login: user.login, code: proofCode(actor.id, user.login) };
}

/** Typing a username proves nothing. Only the account's owner can publish a gist under it. */
export async function finishConnection(actor: Actor, login: string) {
  const user = await findUser(actor, login);
  const code = proofCode(actor.id, user.login);
  const gists = (await gitHubClient().gists(user.login)) ?? [];
  if (!gists.some((g) => g.description?.includes(code) || Object.keys(g.files).some((f) => f.includes(code)))) {
    throw conflict("The code was not found yet. Check that the gist is public, wait a minute, then try again.");
  }
  await rpc("link_account", { p_actor: actor.id, p_provider: "github", p_external: String(user.id), p_login: user.login });
  return { login: user.login };
}
export const disconnect = (actor: Actor) => rpc("unlink_account", { p_actor: actor.id, p_provider: "github" });
