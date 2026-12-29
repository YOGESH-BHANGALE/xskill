import { expect, test } from "@playwright/test";
import { asDatabaseOwner, expectAccessible, newCandidate, newPerson } from "./helpers";

test("candidate connects GitHub, finds a session, and disconnects", async ({ browser }) => {
  const { page } = await newCandidate(browser);
  await page.getByLabel("GitHub username").fill("octo-dev");
  await page.getByRole("button", { name: "Continue" }).click();
  const code = await page.getByText(/^xskill-[0-9a-f]{24}$/).textContent();
  await page.getByRole("button", { name: "I created it, check now" }).click();
  await expect(page.getByText("The code was not found yet.", { exact: false }).first()).toBeVisible();
  await fetch("http://127.0.0.1:3299/__gist", { method: "POST", body: code });
  await page.getByRole("button", { name: "I created it, check now" }).click();
  await page.getByRole("button", { name: "Find sessions" }).click();
  await expect(page.getByText("GitHub checked for sessions").first()).toBeVisible();
  await expect(page.getByText("An automated check failed and later passed.").first()).toBeVisible();
  await expectAccessible(page);
  await page.getByRole("button", { name: "Disconnect", exact: true }).click();
  await page.getByRole("button", { name: "Disconnect GitHub" }).click();
  await expect(page.getByLabel("GitHub username")).toBeVisible();
});

test("a new notification appears without reloading the page", async ({ browser }) => {
  const { page, email } = await newCandidate(browser);
  const first = page.waitForResponse("**/api/updates");
  await page.goto("/dashboard/notifications");
  await first;
  await asDatabaseOwner("insert into public.notifications (user_id, title, body, link) select id, 'Arrived while open', 'Test', '/dashboard' from auth.users where email = $1", [email]);
  await expect(page.getByText("Arrived while open")).toBeVisible({ timeout: 25_000 });
});

test("public pages can be read in Marathi, and the choice survives a new visit", async ({ browser }) => {
  const { page } = await newPerson(browser);
  await page.goto("/");
  await page.getByRole("button", { name: "Language" }).click();
  await page.getByRole("menuitem", { name: "मराठी" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "कौशल्यांचा फक्त दावा नको, पुरावा हवा." })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "mr");
  for (const path of ["/recruiters", "/demo", "/login"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(/[\u0900-\u097f]/);
    await expectAccessible(page);
  }
});
