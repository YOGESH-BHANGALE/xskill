// Opens every page as every demo role, at desktop and phone width. Reports HTTP
// errors, console errors, sideways overflow and dead internal links.
//   node scripts/crawl.mjs [screenshot folder]      (needs: node scripts/e2e-server.mjs)
import { mkdirSync } from "node:fs";
import { chromium } from "@playwright/test";

const base = process.env.BASE_URL ?? "http://localhost:3200";
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
const ROLES = {
  public: { start: ["/", "/about", "/how-it-works", "/candidates", "/recruiters", "/security", "/demo", "/verify", "/login", "/register", "/forgot-password", "/verify/00000000-0000-4000-8000-000000000000"] },
  candidate: { login: "Candidate A", root: "/dashboard" },
  missing: { login: "Candidate B", root: "/dashboard" },
  flagged: { login: "Candidate C", root: "/dashboard" },
  employer: { login: "Employer A", root: "/employer" },
  reviewer: { login: "Reviewer 1", root: "/reviewer" },
  admin: { login: "Administrator", root: "/admin" },
};
const browser = await chromium.launch();
const problems = [];
let pages = 0;
await Promise.all(Object.entries(ROLES).map(async ([role, r]) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  let here = "";
  page.on("console", (m) => m.type() === "error" && !(here.includes("00000000") && m.text().includes("404")) && problems.push(`${role} ${here} console: ${m.text().slice(0, 220)}`));
  page.on("pageerror", (e) => problems.push(`${role} ${here} error: ${e.message.slice(0, 220)}`));
  if (r.login) {
    await page.goto(`${base}/login`);
    await page.getByRole("button", { name: `Sign in as ${r.login}` }).click();
    await page.waitForURL((u) => u.pathname.startsWith(r.root), { timeout: 20_000 });
  }
  const queue = [...(r.start ?? [r.root])];
  const seen = new Set(queue);
  while (queue.length && seen.size < 60) {
    here = queue.shift();
    const res = await page.goto(base + here, { waitUntil: "networkidle" });
    pages++;
    if (res.status() >= 400) problems.push(`${role} ${here} HTTP ${res.status()}`);
    const name = `${role}${here.replace(/[^a-z0-9]+/gi, "_").slice(0, 60)}`;
    if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
    for (const href of await page.$$eval("a[href^='/']", (a) => a.map((x) => x.getAttribute("href")))) {
      const path = href.split("#")[0];
      if (!path || path.startsWith("/api") || seen.has(path) || (r.root && !path.startsWith(r.root))) continue;
      seen.add(path);
      queue.push(path);
    }
    await page.setViewportSize({ width: 390, height: 844 });
    const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (wide > 0) problems.push(`${role} ${here} is ${wide}px too wide on a phone`);
    if (shots) await page.screenshot({ path: `${shots}/${name}-m.png`, fullPage: true });
    await page.setViewportSize({ width: 1280, height: 860 });
  }
  await ctx.close();
}));
await browser.close();
console.log(`${pages} pages opened, ${problems.length} problems`);
for (const p of [...new Set(problems)]) console.log(p);
process.exit(problems.length ? 1 : 0);
