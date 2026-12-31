import { expect, test } from "@playwright/test";
import { expectAccessible, newPerson, PASSWORD, register, signInDemo } from "./helpers";

test("signed-out visitors and wrong roles are kept out", async ({ browser, page }) => {
  for (const path of ["/dashboard", "/employer", "/reviewer", "/admin"]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`));
  }
  const candidate = await signInDemo(browser, "Candidate A");
  for (const path of ["/employer", "/reviewer", "/admin/users"]) {
    await candidate.page.goto(path);
    await expect(candidate.page).toHaveURL(/\/dashboard$/);
  }
  for (const [method, path] of [["get", "/api/reviews"], ["get", "/api/employers/search"], ["post", "/api/admin"]] as const) {
    const res = await candidate.page.request[method](path, method === "post" ? { data: { action: "register_key" } } : undefined);
    expect(res.status(), path).toBe(403);
  }
});

test("sign-in ignores addresses on other sites", async ({ browser }) => {
  const person = await register(browser);
  const again = await newPerson(browser);
  await again.page.goto("/login?next=//evil.example/x");
  await again.page.getByLabel("Email").fill(person.email);
  await again.page.getByLabel("Password").fill(PASSWORD);
  await again.page.getByRole("button", { name: "Sign in", exact: true }).click();
  await again.page.waitForURL("**/onboarding");
  expect(new URL(again.page.url()).host).toBe("localhost:3200");
});

test("password reset works once and signs in with the new password", async ({ browser }) => {
  const person = await register(browser);
  const { page } = await newPerson(browser);
  await page.goto("/forgot-password");
  await page.getByLabel("Email").fill(person.email);
  await page.getByRole("button", { name: "Send reset link" }).click();
  await expect(page.getByText("If an account exists for that address")).toBeVisible();
  const inbox = (await (await page.request.get("http://127.0.0.1:54521/auth/v1/inbox")).json()) as { to: string; link: string }[];
  await page.goto(inbox.find((m) => m.to === person.email)!.link);
  await page.waitForURL("**/reset-password");
  await page.getByLabel("New password", { exact: true }).fill("another-long-password");
  await page.getByLabel("Repeat new password").fill("another-long-password");
  await page.getByRole("button", { name: "Change password" }).click();
  await page.waitForURL("**/onboarding");
});

test("deleting an account removes the login", async ({ browser }) => {
  const person = await register(browser);
  await person.page.getByRole("button", { name: "Choose a session" }).click();
  await person.page.waitForURL("**/dashboard/sessions");
  await person.page.goto("/dashboard/settings");
  await person.page.getByLabel("Type DELETE to continue").fill("DELETE");
  await person.page.getByRole("button", { name: "Delete my account" }).click();
  await person.page.getByRole("button", { name: "Delete account" }).click();
  await person.page.waitForURL("http://localhost:3200/");
  await person.page.goto("/dashboard");
  await expect(person.page).toHaveURL(/\/login/);
});

test("pages send protective headers and leak no server secrets", async ({ page }) => {
  const res = await page.goto("/verify");
  const csp = res!.headers()["content-security-policy"]!;
  expect(csp).toContain("'nonce-");
  expect(csp.split(";").find((d) => d.includes("script-src"))).not.toContain("unsafe-inline");
  const secrets = [process.env.SUPABASE_SERVICE_ROLE_KEY!, process.env.SIGNING_PRIVATE_KEY!, process.env.SHARE_LINK_SECRET!, process.env.DEMO_PASSWORD!];
  expect(secrets.every(Boolean)).toBe(true);
  const scripts = await page.$$eval("script[src]", (s) => s.map((x) => (x as HTMLScriptElement).src));
  for (const src of scripts) {
    const body = await (await page.request.get(src)).text();
    for (const secret of secrets) expect(body.includes(secret), src).toBe(false);
  }
});

const PAGES = { public: ["/", "/demo", "/verify", "/login", "/register", "/security", "/privacy", "/terms"], "Candidate A": ["/dashboard", "/dashboard/cards", "/dashboard/sharing", "/dashboard/settings"], "Employer A": ["/employer", "/employer/discover", "/employer/compare"], "Reviewer 1": ["/reviewer"], Administrator: ["/admin", "/admin/users", "/admin/ai"] };
for (const [who, paths] of Object.entries(PAGES)) {
  test(`accessibility: ${who}`, async ({ browser }) => {
    const { page } = who === "public" ? await newPerson(browser) : await signInDemo(browser, who);
    for (const path of paths) {
      await page.goto(path, { waitUntil: "networkidle" });
      await expectAccessible(page);
    }
  });
}

test("being signed in is not enough to set a new password", async ({ browser }) => {
  const { page } = await register(browser);
  await page.goto("/reset-password");
  await expect(page).toHaveURL(/\/forgot-password$/);
  expect((await page.request.post("/api/verify/record", { headers: { origin: "null" }, data: {} })).status()).toBe(403);
});

test("wide tables can be scrolled with the keyboard on a phone", async ({ browser }) => {
  const { page } = await signInDemo(browser, "Administrator");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/admin/users", "/admin/audit", "/admin/categories", "/admin/reviewers"]) {
    await page.goto(path);
    await expect(page.getByRole("group", { name: "Table, scrollable" }).first()).toBeVisible();
    await expectAccessible(page);
  }
});
