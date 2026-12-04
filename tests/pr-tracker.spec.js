import { test, expect } from "@playwright/test";

const pr = {
  number: 123, title: "A queue that loads promptly", draft: false,
  html_url: "https://github.com/leanprover-community/physlib/pull/123",
  created_at: "2026-12-01T00:00:00Z", user: { login: "reviewer" },
  labels: [], requested_reviewers: [], requested_teams: [],
};

test("shows GitHub PRs while the reviewer report is still pending", async ({ page }) => {
  let releaseReport;
  const pending = new Promise((resolve) => { releaseReport = resolve; });
  await page.route("**/report", async (route) => {
    await pending;
    await route.fulfill({ status: 502, body: "Unavailable" });
  });
  await page.route("https://api.github.com/repos/leanprover-community/physlib/pulls?**", (route) =>
    route.fulfill({ json: [pr] }));
  try {
    await page.goto("/pr-tracker");
    await expect(page.getByRole("link", { name: pr.title })).toBeVisible();
    await expect(page.getByText("Loading reviewer report…", { exact: true })).toBeVisible();
    await page.getByRole("searchbox", { name: "Search pull requests" }).fill("promptly");
  } finally {
    releaseReport();
  }
  await expect(page.getByText(/The reviewer report is unavailable right now/)).toBeVisible();
  await expect(page.getByRole("link", { name: pr.title })).toBeVisible();
  await expect(page.getByRole("searchbox", { name: "Search pull requests" })).toHaveValue("promptly");
});

test("combines statuses and paginates from above the list", async ({ page }) => {
  const prs = Array.from({ length: 65 }, (_, i) => ({
    ...pr, number: i + 1, title: `PR ${i + 1}: Improve the physics library`,
    html_url: `https://github.com/leanprover-community/physlib/pull/${i + 1}`,
    draft: i >= 60, requested_reviewers: i >= 30 && i < 60 ? [{ login: "alice" }] : [],
    labels: [{ name: "t-quantum-mechanics", color: "aabbcc" }],
  }));
  await page.route("**/report", (route) => route.fulfill({ status: 502, body: "Unavailable" }));
  await page.route("https://api.github.com/repos/leanprover-community/physlib/pulls?**", (route) => route.fulfill({ json: prs }));
  await page.goto("/pr-tracker");
  const rows = page.locator("#pr-table tbody tr");
  await expect(rows).toHaveCount(10);
  await page.getByRole("checkbox", { name: "Needs Action" }).check();
  await expect(page.getByRole("checkbox", { name: "Needs Reviewer" })).toBeChecked();
  await expect(page.getByRole("checkbox", { name: "Needs Action" })).toBeChecked();
  await expect(page).toHaveURL(/show=no-reviewer%2Creview/);
  await page.getByRole("button", { name: "Next →" }).first().click();
  await expect(rows.first()).toContainText("PR 11:");
  await page.getByLabel("Rows per page").selectOption("50");
  await expect(rows).toHaveCount(50);
  await expect(rows.first()).toContainText("PR 1:");
  await page.reload();
  await expect(rows).toHaveCount(50);
  await expect(page.getByRole("checkbox", { name: "Needs Action" })).toBeChecked();
  await page.getByRole("checkbox", { name: /^All / }).check();
  await page.getByLabel("Rows per page").selectOption("100");
  await expect(rows).toHaveCount(65);
  await page.screenshot({ path: "/tmp/prq-desktop.png" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "/tmp/prq-mobile.png" });
  await page.getByRole("checkbox", { name: /^All / }).uncheck();
  await expect(page.getByText("No pull requests in the selected statuses.", { exact: false })).toBeVisible();
});
