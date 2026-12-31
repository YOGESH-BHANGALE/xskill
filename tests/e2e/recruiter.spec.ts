import { expect, test } from "@playwright/test";
import { register, signInDemo } from "./helpers";

test("recruiter searches by skill, verifies a card, compares two and asks for access", async ({ browser }) => {
  const { page } = await signInDemo(browser, "Employer B");
  await page.getByRole("link", { name: "See all skills" }).click();
  await page.getByRole("link", { name: /Retry Handling/ }).click();
  await expect(page.getByRole("heading", { name: "API Debugging and Retry Handling" }).first()).toBeVisible();

  await page.getByRole("link", { name: /^Open card: API Debugging/ }).first().click();
  await expect(page.getByRole("heading", { level: 1, name: "Signature valid" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Why this skill is claimed" })).toBeVisible();

  await page.getByLabel("Message to the candidate").fill("We are hiring a backend engineer in Pune.");
  await page.getByRole("button", { name: "Send request" }).click();
  await expect(page.getByText("Your request is with the candidate.")).toBeVisible();

  await page.getByRole("link", { name: "Compare", exact: true }).click();
  await page.getByLabel("Second card").click();
  await page.getByRole("option", { name: /Problem Solving/ }).click();
  await page.getByRole("button", { name: "Compare" }).click();
  await expect(page.getByRole("table").getByText("Signature valid")).toHaveCount(2);

  await page.getByRole("link", { name: "Verification history" }).click();
  await expect(page.getByRole("cell", { name: "Signature valid" }).first()).toBeVisible();
  await page.getByRole("link", { name: "My requests" }).click();
  await expect(page.getByText("We are hiring a backend engineer in Pune.")).toBeVisible();
});

test("a new organisation cannot search until an administrator confirms it", async ({ browser }) => {
  const { page } = await register(browser, "Recruiter");
  const name = `Org ${Date.now()}`;
  await page.getByLabel("Organisation name").fill(name);
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.getByRole("button", { name: "Go to your workspace" }).click();
  await page.waitForURL("**/employer");
  await page.goto("/employer/discover");
  await expect(page.getByRole("heading", { name: "Search opens after confirmation" })).toBeVisible();
  expect((await page.request.get("/api/employers/search?q=api")).status()).toBe(403);

  const admin = await signInDemo(browser, "Administrator");
  await admin.page.goto("/admin/organisations");
  await admin.page.getByRole("button", { name: `Confirm ${name}` }).click();
  await expect(admin.page.getByRole("button", { name: `Confirm ${name}` })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("button", { name: "Search" })).toBeVisible();
});
