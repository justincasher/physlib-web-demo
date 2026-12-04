import { test, expect } from "@playwright/test";

test("home page renders", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/Physlib/);
  await expect(page.getByText("Digitalizing Physics in Lean 4")).toBeVisible();
});
