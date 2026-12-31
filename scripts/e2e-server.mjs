// Everything the browser tests need, in one command: an empty database on its own
// ports, the synthetic demo data, and a production build served on port 3200.
import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startFakeGitHub } from "../tests/helpers/fake-github.mjs";
import { readEnv } from "./local-stack/env.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const bin = (name, file) => path.join(path.dirname(createRequire(import.meta.url).resolve(`${name}/package.json`)), file);
const next = bin("next", "dist/bin/next");
const tsx = bin("tsx", "dist/cli.mjs");

const stack = spawn(process.execPath, ["scripts/local-stack/index.mjs"], { cwd: root, env: { ...process.env, XSKILL_STACK: "e2e" }, stdio: ["ignore", "pipe", "inherit", "ipc"] });
let app, noMail;
const stop = () => {
  app?.kill();
  noMail?.kill();
  if (stack.connected) stack.send("stop");
};
for (const s of ["SIGINT", "SIGTERM"]) process.on(s, stop);
stack.on("exit", (code) => { app?.kill(); noMail?.kill(); process.exit(code ?? 0); });

await new Promise((ready) => stack.stdout.on("data", (d) => { process.stdout.write(d); if (String(d).includes("Local stack ready")) ready(); }));
const env = { ...process.env, ...readEnv(path.join(root, ".env.e2e.local")), NEXT_DIST_DIR: ".next-e2e", NODE_ENV: "production", GITHUB_API_URL: (await startFakeGitHub(3299)).url };
const run = (args) => new Promise((ok, fail) => spawn(process.execPath, args, { cwd: root, env, stdio: "inherit" }).on("exit", (c) => (c === 0 ? ok() : fail(new Error(`${args[0]} exited with ${c}`)))));
try {
  await Promise.all([run([tsx, "--conditions=react-server", "scripts/seed-demo.ts"]), process.argv.includes("--no-build") ? null : run([next, "build"])]);
  // The same build as a site without a mail service, where people sign up with Google only.
  noMail = spawn(process.execPath, [next, "start", "-H", "localhost", "-p", "3201"], { cwd: root, env: { ...env, EMAIL_SIGNUP: "false" }, stdio: "inherit" });
  app = spawn(process.execPath, [next, "start", "-H", "localhost", "-p", "3200"], { cwd: root, env, stdio: "inherit" });
  app.on("exit", stop);
} catch (e) {
  console.error(e.message);
  process.exitCode = 1;
  stop();
}
