import { test, expect } from "@playwright/test";

// The menus share one panel under the bar: a label opens it, another label swaps the
// links inside it, and Escape closes it and hands focus back to the label.
test("menus open, swap and close in one panel", async ({ page }) => {
  await page.goto("/about");
  const panel = page.locator("#site-flyout");
  const learn = page.getByRole("button", { name: "Learn" });
  const about = page.getByRole("button", { name: "About" });

  await expect(panel).toHaveAttribute("data-open", "false");
  await learn.click();
  await expect(learn).toHaveAttribute("aria-expanded", "true");
  await expect(panel).toHaveAttribute("data-open", "true");
  await expect(panel.getByRole("link", { name: "Getting Started" })).toBeVisible();

  await about.click();
  await expect(about).toHaveAttribute("aria-expanded", "true");
  await expect(learn).toHaveAttribute("aria-expanded", "false");
  await expect(panel.getByRole("link", { name: "Team" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(panel).toHaveAttribute("data-open", "false");
  await expect(about).toBeFocused();
});

test("a narrow screen gets a sheet of the sections, then of one section's pages", async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 860 });
  await page.goto("/about");
  await page.getByRole("button", { name: "Menu" }).click();
  const panel = page.locator("#site-flyout");
  await expect(panel).toHaveAttribute("data-open", "true");
  // The sheet lists the sections; choosing one shows its pages.
  await panel.getByRole("button", { name: "Learn and Explore" }).click();
  await expect(panel.getByRole("link", { name: "Globe", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveAttribute("data-open", "false");
});
