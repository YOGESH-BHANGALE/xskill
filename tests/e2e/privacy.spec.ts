import { expect, test, type Page } from "@playwright/test";
import { newCandidate, SECRET_COLLEGE, signInDemo, signMainCard } from "./helpers";

async function grant(page: Page, employer: RegExp, fields: string[]) {
  await page.getByLabel("Employer").click();
  await page.getByRole("option", { name: employer }).click();
  for (const f of fields) await page.getByRole("checkbox", { name: f, exact: true }).check();
  await page.getByRole("button", { name: "Give access" }).click();
  await expect(page.getByRole("button", { name: employer })).toBeVisible();
}

test("identity goes only to the employer it was shared with, until access ends", async ({ browser }) => {
  const c = await newCandidate(browser);
  await c.page.goto("/dashboard/profile");
  await c.page.getByLabel("College").fill(SECRET_COLLEGE);
  await c.page.getByRole("button", { name: "Save" }).click();
  await expect(c.page.getByText("Profile saved")).toBeVisible();
  const cardId = await signMainCard(c.page);
  await c.page.goto(`/dashboard/sharing?card=${cardId}`);
  await grant(c.page, /Northwind/, ["Full name", "Email"]);
  await grant(c.page, /Bluepeak/, []);

  const [a, b] = await Promise.all([signInDemo(browser, "Employer A"), signInDemo(browser, "Employer B")]);
  await Promise.all([a, b].map(({ page }) => page.goto(`/employer/cards/${cardId}`)));
  for (const { page } of [a, b]) await expect(page.getByRole("heading", { level: 1, name: "Signature valid" })).toBeVisible();

  // Employer A sees the two shared fields and nothing more.
  await a.page.getByRole("button", { name: "Show identity details" }).click();
  await expect(a.page.getByText(c.name)).toBeVisible();
  await expect(a.page.getByText(c.email)).toBeVisible();
  expect(await a.page.content()).not.toContain(SECRET_COLLEGE);

  // Employer B sees nothing, on the page or by calling the endpoint directly.
  await expect(b.page.getByRole("button", { name: "Show identity details" })).toHaveCount(0);
  const html = await b.page.content();
  for (const secret of [c.name, c.email, SECRET_COLLEGE]) expect(html).not.toContain(secret);
  const direct = await b.page.request.post(`/api/cards/${cardId}/identity`);
  expect(direct.status()).toBe(403);
  expect(await direct.text()).not.toContain(c.name);

  // The candidate can see who looked, and end it.
  await c.page.goto("/dashboard/privacy");
  await expect(c.page.getByRole("row", { name: /Northwind.*Full name, Email.*UTC/ })).toBeVisible();
  await c.page.getByRole("button", { name: /End access for Northwind/ }).click();
  await c.page.getByRole("dialog").getByRole("button", { name: "End access" }).click();
  await expect(c.page.getByRole("heading", { name: "Ended and expired permissions" })).toBeVisible();
  expect((await a.page.request.post(`/api/cards/${cardId}/identity`)).status()).toBe(403);
  await a.page.goto(`/employer/cards/${cardId}`);
  await expect(a.page.getByRole("heading", { name: "There is nothing at this address" })).toBeVisible();
  expect(await a.page.content()).not.toContain("EVT-A-010");
  // Employer B keeps the access it had.
  await b.page.reload();
  await expect(b.page.getByRole("heading", { level: 1, name: "Signature valid" })).toBeVisible();
});

test("the public demo shows the same rule", async ({ page }) => {
  await page.goto("/demo#privacy");
  await page.getByRole("button", { name: "Ask the server as both employers" }).click();
  await expect(page.getByRole("region", { name: /Northwind/ })).toContainText("asha.demo@xskill.example");
  await expect(page.getByRole("region", { name: /Bluepeak/ })).toContainText("The server returned no identity fields.");
});
