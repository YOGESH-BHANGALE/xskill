import { expect, test, type Page } from "@playwright/test";
import { newCandidate, processSession, signInDemo } from "./helpers";

async function decide(page: Page, choice: string, reason: string, corrected?: string) {
  await page.getByRole("radio", { name: new RegExp(`^${choice}`) }).check();
  if (corrected) await page.getByLabel("Corrected claim", { exact: true }).fill(corrected);
  await page.getByLabel("Reason", { exact: true }).fill(reason);
  await page.getByRole("button", { name: "Record decision" }).click();
}

test("flagged claim: context, decision, appeal to a second reviewer, corrected card", async ({ browser }) => {
  const { page } = await newCandidate(browser);
  await processSession(page, /Rounding error in import/);
  await expect(page.getByText("Flagged for review").first()).toBeVisible();
  await expect(page.getByText("Possible innocent explanation").first()).toBeVisible();

  // A flagged claim can be drafted but not approved, in the page or through the API.
  await page.getByRole("button", { name: "Create draft card" }).click();
  await page.getByRole("button", { name: "Create draft", exact: true }).click();
  await page.waitForURL(/\/dashboard\/cards\/[0-9a-f-]{36}$/);
  const cardUrl = page.url();
  await expect(page.getByRole("button", { name: "Approve this version" })).toBeDisabled();
  expect((await page.request.post(`/api/cards/${cardUrl.split("/").at(-1)}/approve`, { data: { version: 1, approve: true } })).ok()).toBe(false);

  await page.goto("/dashboard/reviews");
  await page.getByRole("link", { name: /Data Debugging/ }).click();
  await page.waitForURL(/\/dashboard\/reviews\/[0-9a-f-]{36}$/);
  const caseId = page.url().split("/").at(-1)!;
  await page.getByLabel("Add context").fill("A watch task re-ran the same script every twenty seconds.");
  await page.getByRole("button", { name: "Send to a reviewer" }).click();
  await expect(page.getByText("Candidate added context")).toBeVisible();

  const one = await signInDemo(browser, "Reviewer 1");
  await one.page.goto(`/reviewer/cases/${caseId}`);
  await expect(one.page.getByText("Evidence and history open once the case is assigned to you.")).toBeVisible();
  await one.page.getByRole("button", { name: "Take this case" }).click();
  await expect(one.page.getByText("A watch task re-ran the same script every twenty seconds.")).toBeVisible();
  await decide(one.page, "Do not support", "The identical timings leave the work itself unclear.");
  await expect(one.page.getByText("Claim not supported by you")).toBeVisible();

  await page.reload();
  await page.getByRole("button", { name: "Appeal this decision" }).click();
  await page.getByLabel("Your reason").fill("The last three events were done by hand after the watch task ended.");
  await page.getByRole("button", { name: "Send appeal" }).click();
  await expect(page.getByText("Candidate appealed")).toBeVisible();

  // The first reviewer cannot take the appeal.
  expect((await one.page.request.post(`/api/reviews/${caseId}/claim`)).status()).toBe(403);

  const two = await signInDemo(browser, "Reviewer 2");
  await two.page.goto("/reviewer/appeals");
  await two.page.goto(`/reviewer/cases/${caseId}`);
  await two.page.getByRole("button", { name: "Take this case" }).click();
  await decide(two.page, "Correct the claim", "The final failure, edit and pass support a narrower claim.", "Fixed one rounding case and confirmed it with test T33.");
  await expect(two.page.getByText("Claim corrected on appeal by you")).toBeVisible();

  // Both decisions stay in the history, and the candidate approves the new wording.
  await page.reload();
  await expect(page.getByText("Claim not supported", { exact: true })).toBeVisible();
  await expect(page.getByText("Claim corrected on appeal")).toBeVisible();
  await page.goto(cardUrl);
  await expect(page.getByRole("heading", { level: 2, name: "Data Debugging" })).toBeVisible();
  await expect(page.getByText("Fixed one rounding case and confirmed it with test T33.").first()).toBeVisible();
  await page.getByRole("button", { name: "Approve this version" }).click();
  await page.getByRole("button", { name: "Sign card" }).click();
  await expect(page.getByText("Signature valid").first()).toBeVisible();
});
