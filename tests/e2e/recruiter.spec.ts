import { expect, test } from "@playwright/test";
import { createLink, newCandidate, register, signInDemo, signMainCard } from "./helpers";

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
  // A listed card stays reachable from the history, with its title.
  await expect(page.getByRole("link", { name: "API Debugging and Retry Handling" }).first()).toBeVisible();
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

  // Suspending asks first, and the recruiter is told instead of being asked to register again.
  await admin.page.getByRole("button", { name: `Suspend ${name}` }).click();
  await admin.page.getByRole("dialog").getByRole("button", { name: "Suspend", exact: true }).click();
  await expect(admin.page.getByRole("button", { name: `Suspend ${name}` })).toHaveCount(0);
  await page.goto("/employer/discover");
  await page.waitForURL("**/employer");
  await expect(page.getByRole("heading", { name: "Your organisation is suspended" })).toBeVisible();
  await page.goto("/employer/organisation");
  await expect(page.getByLabel("Organisation name")).toHaveCount(0);
});

test("a card received by link offers the workspace only when it can be opened there", async ({ browser }) => {
  const candidate = await newCandidate(browser);
  await signMainCard(candidate.page);
  const link = await createLink(candidate.page);
  const { page } = await signInDemo(browser, "Employer A");
  await page.goto(link);
  await expect(page.getByRole("heading", { level: 1, name: "Signature valid" })).toBeVisible();
  await expect(page.getByText("ask the candidate to give your organisation access")).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in workspace" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Go to my area" })).toBeVisible();
});
