// Docker-free Supabase-compatible stack for development and tests:
// real PostgreSQL 17 + real PostgREST + a small auth emulator behind one gateway.
//
//   node scripts/local-stack/index.mjs            start (data kept in .local/dev)
//   node scripts/local-stack/index.mjs --reset    start from an empty database
//   XSKILL_STACK=test|e2e ...                     isolated copies on other ports, always empty at start
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import EmbeddedPostgres from "embedded-postgres";
import pg from "pg";
import { createAuthEmulator } from "./auth-emulator.mjs";
import { ensureEnv } from "./env.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
// Integration tests and browser tests each get their own copy, so they can run at the same time.
const stack = ["test", "e2e"].find((s) => s === process.env.XSKILL_STACK) ?? "dev";
const isTest = stack !== "dev";
const offset = { dev: 0, test: 100, e2e: 200 }[stack];
const ports = { api: 54321 + offset, db: 54322 + offset, rest: 54323 + offset, app: 3000 + offset };
const local = path.join(root, ".local");
const dataDir = path.join(local, stack);
const envFile = path.join(root, isTest ? `.env.${stack}.local` : ".env.local");
const reset = process.argv.includes("--reset") || isTest;

const PGRST = "v14.18";
const PGRST_ASSETS = {
  "win32-x64": { file: `postgrest-${PGRST}-windows-x86-64.zip`, sha256: "f24ca175b34d1ec0f3fc6d4c778f279f70577f6b3784b19aaa321e22bc3959b9" },
  "linux-x64": { file: `postgrest-${PGRST}-linux-static-x86-64.tar.xz` },
  "linux-arm64": { file: `postgrest-${PGRST}-linux-static-aarch64.tar.xz` },
  "darwin-arm64": { file: `postgrest-${PGRST}-macos-aarch64.tar.xz` },
};

async function ensurePostgrest() {
  const bin = path.join(local, "bin", PGRST, process.platform === "win32" ? "postgrest.exe" : "postgrest");
  if (existsSync(bin)) return bin;
  const asset = PGRST_ASSETS[`${process.platform}-${process.arch}`];
  if (!asset) throw new Error(`No PostgREST build for ${process.platform}-${process.arch}. Use "supabase start" instead.`);
  console.log(`Downloading PostgREST ${PGRST}...`);
  const res = await fetch(`https://github.com/PostgREST/postgrest/releases/download/${PGRST}/${asset.file}`);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const sum = createHash("sha256").update(buf).digest("hex");
  if (asset.sha256 && sum !== asset.sha256) throw new Error(`PostgREST checksum mismatch: ${sum}`);
  mkdirSync(path.dirname(bin), { recursive: true });
  const archive = path.join(path.dirname(bin), asset.file);
  writeFileSync(archive, buf);
  // bsdtar ships with Windows 10+, and also unpacks zip files.
  const tar = process.platform === "win32" ? path.join(process.env.SystemRoot ?? "C:\\Windows", "System32", "tar.exe") : "tar";
  await new Promise((ok, no) => spawn(tar, ["-xf", archive, "-C", path.dirname(bin)], { stdio: "inherit" }).on("exit", (c) => (c === 0 ? ok() : no(new Error("Unpack failed")))));
  rmSync(archive);
  if (process.platform !== "win32") chmodSync(bin, 0o755);
  return bin;
}

async function migrate(client) {
  const dir = path.join(root, "supabase", "migrations");
  const done = new Set((await client.query("select version from supabase_migrations.schema_migrations")).rows.map((r) => r.version));
  const files = readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  for (const file of files) {
    const [version] = file.split("_");
    if (done.has(version)) continue;
    await client.query("begin");
    try {
      await client.query(readFileSync(path.join(dir, file), "utf8"));
      await client.query("insert into supabase_migrations.schema_migrations values ($1,$2)", [version, file]);
      await client.query("commit");
      console.log(`Applied ${file}`);
    } catch (e) {
      await client.query("rollback");
      throw new Error(`${file}: ${e.message}${e.where ? `\n${e.where}` : ""}${e.position ? ` (at character ${e.position})` : ""}`);
    }
  }
  await client.query(readFileSync(path.join(root, "supabase", "seed.sql"), "utf8"));
}

const env = await ensureEnv(envFile, { apiPort: ports.api, appPort: ports.app });
const postgrestBin = await ensurePostgrest();
if (reset && existsSync(dataDir)) rmSync(dataDir, { recursive: true, force: true });

const postgres = new EmbeddedPostgres({
  databaseDir: dataDir, user: "postgres", password: "postgres", port: ports.db, persistent: true,
  initdbFlags: ["--encoding=UTF8", "--locale=C"],
  postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
  onLog: () => {}, onError: (e) => process.env.DEBUG && console.error(String(e)),
});
const fresh = !existsSync(path.join(dataDir, "PG_VERSION"));
if (fresh) await postgres.initialise();
await postgres.start();

const uri = `postgres://postgres:postgres@127.0.0.1:${ports.db}/postgres`;
const pool = new pg.Pool({ connectionString: uri, max: 5 });
pool.on("error", () => {});
let rest;
let server;
let stopping = false;
async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  server?.close();
  rest?.kill();
  await pool.end().catch(() => {});
  await postgres.stop().catch(() => {});
  process.exit(code);
}
process.on("SIGINT", () => stop());
process.on("SIGTERM", () => stop());
// Windows has no graceful signals between processes, so tests stop the stack with a message.
process.on("message", (m) => m === "stop" && stop());
if (process.send) process.on("disconnect", () => stop());

try {
  const client = await pool.connect();
  try {
    if (fresh) await client.query(readFileSync(path.join(root, "scripts/local-stack/bootstrap.sql"), "utf8"));
    await migrate(client);
  } finally {
    client.release();
  }
} catch (e) {
  console.error(e.message);
  // A half-created database would fail differently next time.
  if (fresh) {
    await pool.end();
    await postgres.stop();
    rmSync(dataDir, { recursive: true, force: true });
    process.exit(1);
  }
  await stop(1);
}

// PostgREST on Windows needs libpq, which the embedded PostgreSQL package carries.
const pkg = `@embedded-postgres/${process.platform === "win32" ? "windows" : process.platform}-${process.arch}`;
const libDir = path.join(path.dirname(createRequire(import.meta.url).resolve(pkg)), "..", "native", process.platform === "win32" ? "bin" : "lib");
rest = spawn(postgrestBin, [], {
  env: {
    ...process.env, PATH: `${libDir}${path.delimiter}${process.env.PATH ?? process.env.Path}`,
    PGRST_DB_URI: `postgres://authenticator:postgres@127.0.0.1:${ports.db}/postgres`,
    PGRST_DB_SCHEMAS: "public", PGRST_DB_ANON_ROLE: "anon", PGRST_JWT_SECRET: env.LOCAL_JWT_SECRET,
    PGRST_SERVER_HOST: "127.0.0.1", PGRST_SERVER_PORT: String(ports.rest), PGRST_LOG_LEVEL: "error", PGRST_DB_MAX_ROWS: "1000",
  },
  stdio: ["ignore", process.env.DEBUG ? "inherit" : "ignore", "inherit"],
});
rest.on("exit", (c) => {
  if (!stopping) {
    console.error(`PostgREST stopped (${c}).`);
    void stop(1);
  }
});

const auth = createAuthEmulator({ pool, jwtSecret: env.LOCAL_JWT_SECRET, baseUrl: `http://127.0.0.1:${ports.api}` });
server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://127.0.0.1:${ports.api}`);
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks);
  if (url.pathname.startsWith("/auth/v1")) {
    let body;
    try {
      body = raw.length ? JSON.parse(raw.toString("utf8")) : undefined;
    } catch {
      body = undefined;
    }
    const out = await auth(req, url.pathname.slice("/auth/v1".length), url.searchParams, body);
    res.writeHead(out.status, { "content-type": "application/json", ...out.headers });
    return res.end(out.body === undefined || out.body === null ? undefined : JSON.stringify(out.body));
  }
  if (url.pathname.startsWith("/rest/v1")) {
    const headers = { ...req.headers, host: `127.0.0.1:${ports.rest}` };
    if (!headers.authorization && headers.apikey) headers.authorization = `Bearer ${headers.apikey}`;
    const proxied = http.request(
      { host: "127.0.0.1", port: ports.rest, method: req.method, path: (url.pathname.slice("/rest/v1".length) || "/") + url.search, headers },
      (r) => {
        res.writeHead(r.statusCode, r.headers);
        r.pipe(res);
      },
    );
    proxied.on("error", () => {
      res.writeHead(502, { "content-type": "application/json" });
      res.end('{"message":"PostgREST is not ready"}');
    });
    return proxied.end(raw);
  }
  res.writeHead(404).end();
});
server.listen(ports.api, "127.0.0.1", async () => {
  for (let i = 0; i < 100; i++) {
    const ok = await fetch(`http://127.0.0.1:${ports.api}/rest/v1/skills?select=slug&limit=1`, { headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY } }).then((r) => r.ok, () => false);
    if (ok) {
      console.log(`Local stack ready: ${`http://127.0.0.1:${ports.api}`} (database on ${ports.db})`);
      return;
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  console.error("PostgREST did not become ready.");
  await stop(1);
});
