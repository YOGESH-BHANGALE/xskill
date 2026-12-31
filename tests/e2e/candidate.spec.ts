import { expect, test } from "@playwright/test";
import { createLink, expectAccessible, newCandidate, newPerson, processSession, signMainCard } from "./helpers";

test("candidate goes from registration to a verified shared card, then revokes it", async ({ browser }) => {
  const { page, name, email } = await newCandidate(browser);
  await signMainCard(page);
  const url = await createLink(page);

  await page.getByRole("button", { name: "QR code" }).click();
  await expect(page.getByRole("img", { name: /QR code for the link/ })).toBeVisible();
  await page.keyboard.press("Escape");

  const visitor = await newPerson(browser);
  await visitor.page.goto(url);
  await expect(visitor.page.getByRole("heading", { level: 1, name: "Signature valid" })).toBeVisible();
  await expect(visitor.page.getByText("EVT-A-010").first()).toBeVisible();
  const html = await visitor.page.content();
  expect(html).not.toContain(name);
  expect(html).not.toContain(email);

  await page.getByText("Change or withdraw").click();
  await page.getByRole("button", { name: "Revoke card" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Revoke card" }).click();
  await expect(page.getByText("Card revoked").first()).toBeVisible();
  await visitor.page.reload();
  await expect(visitor.page.getByRole("heading", { level: 1, name: "Card revoked" })).toBeVisible();
  await expect(visitor.page.getByText("Signature valid")).toHaveCount(0);

  await page.getByRole("button", { name: "Revoke", exact: true }).click();
  await page.getByRole("button", { name: "Revoke link" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0); // closes when the server has answered
  await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(0);
  await visitor.page.reload();
  await expect(visitor.page.getByRole("heading", { name: "No card is available at this address" })).toBeVisible();
});

test("declining consent collects nothing, and session data can be deleted", async ({ browser }) => {
  const { page } = await newCandidate(browser);
  await page.getByRole("link", { name: /Rounding error in import/ }).click();
  await page.waitForURL(/\/dashboard\/sessions\/[0-9a-f-]{36}$/);
  const id = page.url().split("/").at(-1);
  await page.getByRole("button", { name: "No, do not read" }).click();
  await expect(page.getByText("You said no. No events were collected.").first()).toBeVisible();
  const events = await page.request.get(`/api/evidence?sessionId=${id}`);
  expect((await events.json()).data).toEqual([]);

  await page.getByRole("button", { name: "Delete session data" }).click();
  await page.getByRole("button", { name: "Delete session", exact: true }).click();
  await page.waitForURL("**/dashboard/sessions");
  await expect(page.getByRole("link", { name: /Rounding error in import/ })).toHaveCount(0);
});

test("the dashboard and summaries switch to Marathi while IDs stay the same", async ({ browser }) => {
  const { page } = await newCandidate(browser);
  await signMainCard(page);
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("menuitem", { name: "मराठी" }).click();
  await expect(page.getByRole("link", { name: "कौशल्य कार्डे" }).first()).toBeVisible();
  await expect(page.locator('p[lang="mr"]').first()).toContainText("T17");
  await expect(page.getByText("EVT-A-010").first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole("link", { name: "माझे काम" }).first()).toBeVisible();
});

test("the paused agent fetches one missing result and the claim becomes supported", async ({ browser }) => {
  const { page } = await newCandidate(browser);
  await processSession(page, /Webhook timeout/);
  const claim = page.getByRole("article", { name: "API Debugging and Error Handling" });
  await expect(claim.getByText("The result of test T21 after edit EVT-B-006")).toBeVisible();
  await expectAccessible(page);
  await claim.getByRole("button", { name: "Yes, look for it" }).click();
  await expect(claim.getByText("Supported").first()).toBeVisible({ timeout: 20_000 });
  await expect(claim.getByRole("button", { name: "Yes, look for it" })).toHaveCount(0);
  await page.getByText("What was collected and how it was checked").click();
  await expect(page.getByText("The agent is paused until you approve a card.")).toBeVisible();
});

test("the accuracy page shows the misses as well", async ({ browser }) => {
  const { page } = await newPerson(browser);
  await page.goto("/accuracy");
  await expect(page.getByText("11 of 12")).toBeVisible();
  await expect(page.getByText("8 of 10")).toBeVisible();
  await expectAccessible(page);
  await page.setViewportSize({ width: 390, height: 844 }); // the tables scroll sideways here
  await expectAccessible(page);
});
