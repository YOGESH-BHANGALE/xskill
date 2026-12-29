import { randomUUID } from "node:crypto";
import AxeBuilder from "@axe-core/playwright";
import { config } from "dotenv";
import pg from "pg";
import { expect, type Browser, type BrowserContext, type Page } from "@playwright/test";

config({ path: ".env.e2e.local", quiet: true });
export const PASSWORD = "browser-test-password";
export const SECRET_COLLEGE = "Hidden College of Tests";

/** Each person gets an own browser session and address, so rate limits count them separately. */
export async function newPerson(browser: Browser): Promise<{ ctx: BrowserContext; page: Page }> {
  const ip = `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 250)).join(".")}`;
  const ctx = await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": ip }, reducedMotion: "reduce" });
  return { ctx, page: await ctx.newPage() };
}
export async function signInDemo(browser: Browser, label: string) {
  const p = await newPerson(browser);
  await p.page.goto("/login");
  await p.page.getByRole("button", { name: `Sign in as ${label}` }).click();
  await p.page.waitForURL(/\/(dashboard|employer|reviewer|admin)$/);
  return p;
}
export async function register(browser: Browser, role: "Candidate" | "Recruiter" = "Candidate") {
  const p = await newPerson(browser);
  const id = randomUUID().slice(0, 8);
  const person = { name: `Private Person ${id}`, email: `e2e-${id}@test.example` };
  await p.page.goto("/register");
  await p.page.getByText(role, { exact: true }).click();
  await p.page.getByLabel("Full name").fill(person.name);
  await p.page.getByLabel("Email").fill(person.email);
  await p.page.getByLabel("Password").fill(PASSWORD);
  await p.page.getByRole("button", { name: "Create account" }).click();
  await p.page.waitForURL("**/onboarding");
  return { ...p, ...person };
}
export async function newCandidate(browser: Browser) {
  const c = await register(browser);
  await c.page.getByRole("button", { name: "Choose a session" }).click();
  await c.page.waitForURL("**/dashboard/sessions");
  await c.page.getByRole("button", { name: "Add demo sessions" }).first().click();
  await expect(c.page.getByRole("link", { name: /Duplicate orders on retry/ })).toBeVisible();
  return c;
}
export async function processSession(page: Page, title: string | RegExp) {
  await page.goto("/dashboard/sessions");
  await page.getByRole("link", { name: title }).click();
  await page.getByLabel("Purpose", { exact: true }).click();
  await page.getByRole("option", { name: "Internship" }).click();
  await page.getByRole("checkbox", { name: /I agree that Xskill/ }).check();
  await page.getByRole("button", { name: "Give consent and process" }).click();
  await expect(page.getByRole("heading", { name: "What was collected" })).toBeVisible({ timeout: 20_000 });
}
/** Creates, approves and signs the main card. Returns its ID. */
export async function signMainCard(page: Page) {
  await processSession(page, /Duplicate orders on retry/);
  const claim = page.getByRole("article", { name: "API Debugging and Retry Handling" });
  await claim.getByRole("button", { name: "Create card" }).click();
  await page.getByRole("button", { name: "Create draft" }).click();
  await page.waitForURL(/\/dashboard\/cards\/[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "Approve this version" }).click();
  await page.getByRole("button", { name: "Sign card" }).click();
  await expect(page.getByText("Signature valid").first()).toBeVisible();
  return page.url().split("/").at(-1)!;
}
export async function createLink(page: Page, label = "Test link") {
  await page.getByLabel("Name this link").fill(label);
  await page.getByRole("button", { name: "Create link" }).click();
  const url = await page.getByRole("link", { name: "Open", exact: true }).first().getAttribute("href");
  return url!;
}
/** The database as its owner, for tests that need to do what no user can. */
export async function asDatabaseOwner(sql: string, values: unknown[] = []) {
  const client = new pg.Client("postgres://postgres:postgres@127.0.0.1:54522/postgres");
  await client.connect();
  try {
    await client.query("set session_replication_role = replica"); // skips the triggers that block edits
    return await client.query(sql, values);
  } finally {
    await client.end();
  }
}
export async function expectAccessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(" | ")}`)).toEqual([]);
}
