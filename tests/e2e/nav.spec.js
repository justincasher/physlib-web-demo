import { test, expect } from "@playwright/test";

// Each label has a list of its own under it: pointing at a label opens its list, pointing
// at another closes the first, and Escape closes the list and hands focus back to the
// label. A label is not a link.
test("menus open under their labels and close", async ({ page }) => {
  await page.goto("/about");
  const list = page.locator("#site-dropdown");
  const learn = page.getByRole("button", { name: "Learn", exact: true });
  const about = page.getByRole("button", { name: "About" });

  await expect(list).toHaveCount(0);
  await learn.hover();
  await expect(learn).toHaveAttribute("aria-expanded", "true");
  await expect(list.getByRole("link", { name: "Getting Started" })).toBeVisible();

  await about.hover();
  await expect(about).toHaveAttribute("aria-expanded", "true");
  await expect(learn).toHaveAttribute("aria-expanded", "false");
  await expect(list.getByRole("link", { name: "Our Team" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  await expect(about).toBeFocused();
  await expect(page).toHaveURL(/\/about$/);
});

test("a narrow screen gets a sheet of the sections, then of one section's pages", async ({ page }) => {
  await page.setViewportSize({ width: 430, height: 860 });
  await page.goto("/about");
  await page.getByRole("button", { name: "Menu" }).click();
  const panel = page.locator("#site-flyout");
  await expect(panel).toHaveAttribute("data-open", "true");
  // The sheet lists the sections; choosing one shows its pages.
  await panel.getByRole("button", { name: "Explore", exact: true }).click();
  await expect(panel.getByRole("link", { name: "The Physlib Globe" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(panel).toHaveAttribute("data-open", "false");
});
