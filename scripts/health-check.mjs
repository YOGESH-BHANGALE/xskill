// Checks a running site from outside, as a visitor would: node scripts/health-check.mjs [address]
// The daily GitHub workflow runs it. It reads the database, needs no secrets and changes nothing.
const base = (process.argv[2] || "https://xskill-wheat.vercel.app").replace(/\/$/, "");
const get = (path) => fetch(base + path, { redirect: "manual", signal: AbortSignal.timeout(20_000) });
const checks = {
  "Home page opens": async () => (await get("/")).status === 200,
  "Sign-in page offers Google": async () => (await (await get("/login")).text()).includes("Continue with Google"),
  "Database answers with an active signing key": async () => (await (await get("/api/keys")).json()).data.some((k) => k.status === "active"),
  "Private pages ask for sign-in": async () => (await get("/dashboard")).headers.get("location")?.includes("/login") === true,
  "Private data is refused": async () => (await get("/api/evidence")).status === 401,
};
let failed = 0;
for (const [name, check] of Object.entries(checks)) {
  let ok = false;
  for (let attempt = 1; attempt <= 3 && !ok; attempt++) {
    if (attempt > 1) await new Promise((r) => setTimeout(r, 5000)); // a cold start is not an outage
    ok = await check().catch(() => false);
  }
  if (!ok) failed++;
  console.log(`${ok ? "ok    " : "FAILED"} ${name}`);
}
process.exitCode = failed ? 1 : 0;
