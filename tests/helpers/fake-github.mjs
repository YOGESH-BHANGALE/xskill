// A stand-in for GitHub's public API, for tests only. The shapes follow api.github.com.
import http from "node:http";

const at = (min) => new Date(Date.parse("2026-12-01T10:00:00Z") + min * 60_000).toISOString();
const run = (id, conclusion, sha, start, extra = {}) => ({ id, name: "Secret Workflow", head_branch: "main", head_sha: sha, workflow_id: 77, event: "push", conclusion, run_started_at: at(start), updated_at: at(start + 3), ...extra });
const SHA = { a: "a".repeat(40), b: "b".repeat(40), c: "c".repeat(40), d: "d".repeat(40) };

export function startFakeGitHub(port = 0) {
  const gists = [];
  const state = { limited: false, requests: [] }; // limited: refuse commit details, as if the hourly limit ran out midway
  const runs = [run(101, "failure", SHA.a, 0), run(102, "failure", SHA.b, 30), run(103, "success", SHA.c, 60), run(104, "failure", SHA.d, 90), run(105, "success", SHA.d, 95)];
  const commit = (sha, min, login, files) => ({ sha, author: { login }, commit: { message: "private message", author: { name: "Real Name" }, committer: { date: at(min) } }, files });
  const commits = {
    [SHA.a]: commit(SHA.a, -5, "octo-dev", [{ filename: "tests/pay.test.ts", additions: 30, deletions: 0 }]),
    [SHA.b]: commit(SHA.b, 25, "octo-dev", [{ filename: "src/pay.ts", additions: 5, deletions: 1 }, { filename: "README.md", additions: 9, deletions: 0 }]),
    [SHA.c]: commit(SHA.c, 55, "octo-dev", [{ filename: "src/pay.ts", additions: 12, deletions: 4 }, { filename: "package.json", additions: 1, deletions: 1 }]),
    [SHA.d]: commit(SHA.d, 40, "someone-else", [{ filename: "src/other.ts", additions: 99, deletions: 0 }]),
  };
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://x");
    const send = (body, status = 200) => { res.writeHead(status, { "content-type": "application/json" }); res.end(JSON.stringify(body)); };
    const p = url.pathname.replace(/^\/users\/[^/]+/, (m) => m.toLowerCase()); // GitHub ignores case in usernames
    if (req.method === "POST" && p === "/__gist") {
      let body = "";
      req.on("data", (d) => (body += d)).on("end", () => { gists.push({ description: body, files: { "proof.txt": {} } }); send({}); });
      return;
    }
    state.requests.push(p);
    if (state.limited && p.includes("/commits/")) return send({ message: "API rate limit exceeded" }, 403);
    if (p === "/users/octo-dev") return send({ id: 9001, login: "octo-dev", type: "User", name: "Real Name" });
    if (p === "/users/busy-dev") return send({ message: "rate limit" }, 403);
    if (p === "/users/octo-dev/gists") return send(gists);
    if (p === "/users/octo-dev/repos") return send([{ name: "shop", fork: false, private: false }, { name: "copied", fork: true, private: false }]);
    if (p === "/repos/octo-dev/shop/actions/runs") return send({ workflow_runs: runs });
    const one = /^\/repos\/octo-dev\/shop\/actions\/runs\/(\d+)$/.exec(p);
    if (one) { const r = runs.find((x) => x.id === Number(one[1])); return r ? send(r) : send({}, 404); }
    if (p === `/repos/octo-dev/shop/compare/${SHA.a}...${SHA.c}`) return send({ commits: [commits[SHA.b], commits[SHA.d], commits[SHA.c]].map((c) => ({ ...c, files: undefined })) });
    const c = /^\/repos\/octo-dev\/shop\/commits\/(\w+)$/.exec(p);
    if (c && commits[c[1]]) return send(commits[c[1]]);
    return send({ message: "Not Found" }, 404);
  });
  return new Promise((ok) => server.listen(port, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${server.address().port}`, gists, state, close: () => server.close() })));
}
