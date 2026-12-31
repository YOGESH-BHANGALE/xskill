import { expect, test } from "@playwright/test";
import { newPerson } from "./helpers";

// The local auth server plays Google here. This covers our side of the exchange, not Google itself.
test("a new person signs in with Google, chooses a role, and has no password to change", async ({ browser }) => {
  const { page } = await newPerson(browser);
  await page.goto("/login?next=//evil.example");
  await page.getByRole("button", { name: "Continue with Google" }).click();
  await page.waitForURL("http://localhost:3200/onboarding");
  await expect(page.getByRole("heading", { name: "How will you use Xskill?" })).toBeVisible();
  await page.goto("/admin");
  await expect(page).not.toHaveURL(/\/admin/);
  await page.goto("/onboarding");
  await page.getByRole("button", { name: /I want to show my skills/ }).click();
  await page.getByRole("button", { name: "Choose a session" }).click();
  await page.waitForURL("**/dashboard/sessions");
  await page.goto("/dashboard/settings");
  await expect(page.getByText("You sign in with Google.")).toBeVisible();
  await expect(page.getByLabel("Current password")).toHaveCount(0);
});

test("an unfinished or forged Google sign-in gives no session", async ({ browser }) => {
  const { page } = await newPerson(browser);
  for (const query of ["via=google&error=access_denied", "via=google&code=made-up-code"]) {
    await page.goto(`/auth/callback?${query}`);
    await expect(page).toHaveURL(/\/login\?error=google/);
    await expect(page.getByText("Google sign-in was not completed. Try again.")).toBeVisible();
  }
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/login/);
});
