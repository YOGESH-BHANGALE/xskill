import { expect, test } from "@playwright/test";
import { asDatabaseOwner, createLink, newCandidate, newPerson, signMainCard } from "./helpers";

test("changing one field of a signed record makes the live check fail", async ({ page }) => {
  await page.goto("/demo");
  const lab = page.getByTestId("lab-result");
  await expect(lab.getByText("Signature valid")).toBeVisible();
  await page.getByRole("checkbox", { name: "Turn the failed test into a pass" }).check();
  await expect(lab.getByText("Signature invalid")).toBeVisible();
  await expect(page.getByText("Content does not match the stored hash")).toBeVisible();
  await expect(page.getByText("Signature does not match the content")).toBeVisible();
  // Replacing the hash as well does not help.
  await page.getByRole("checkbox", { name: "Also replace the stored hash" }).check();
  await expect(page.getByText("Content matches the stored hash")).toBeVisible();
  await expect(page.getByText("Signature does not match the content")).toBeVisible();
  await expect(lab.getByText("Signature invalid")).toBeVisible();
  await page.getByRole("button", { name: "Restore the signed record" }).click();
  await expect(lab.getByText("Signature valid")).toBeVisible();
});

test("a record changed directly in the database is reported as invalid", async ({ browser }) => {
  const { page } = await newCandidate(browser);
  const cardId = await signMainCard(page);
  const url = await createLink(page);
  const visitor = await newPerson(browser);
  await visitor.page.goto(url);
  await expect(visitor.page.getByRole("heading", { level: 1, name: "Signature valid" })).toBeVisible();

  const changed = await asDatabaseOwner(`update public.skill_card_versions set payload = jsonb_set(payload, '{claim}', '"Built the whole platform alone."') where card_id = $1`, [cardId]);
  expect(changed.rowCount).toBe(1);
  await visitor.page.reload();
  await expect(visitor.page.getByRole("heading", { level: 1, name: "Signature invalid" })).toBeVisible();
  await expect(visitor.page.getByText("Signature valid")).toHaveCount(0);
  await expect(visitor.page.getByText("Content does not match its SHA-256 hash")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Signature invalid").first()).toBeVisible();
});

test("extending the expiry date outside the signature has no effect", async ({ browser }) => {
  const { page } = await newCandidate(browser);
  const cardId = await signMainCard(page);
  const url = await createLink(page);
  await asDatabaseOwner(`update public.skill_card_versions set payload = jsonb_set(payload, '{expiresAt}', '"2099-01-01T00:00:00.000Z"') where card_id = $1`, [cardId]);
  await page.goto(url);
  await expect(page.getByRole("heading", { level: 1, name: "Signature invalid" })).toBeVisible();
});
