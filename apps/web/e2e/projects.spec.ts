import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

/** Its own office, so Projects lists exactly what this test makes (tidy-office-panels). */
const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

test("Projects remembers: parks-and-recs shows with its last work even when nobody is in it", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  // A note from two and a half hours ago: long since quiet, so nobody is "in" the project right now.
  const twoHoursAgo = new Date(Date.now() - 150 * 60_000).toISOString();
  await office.post("tool_started", "reviewer", { tool: "Read", occurredAt: twoHoursAgo });
  await office.post("reply_ready", "reviewer", { occurredAt: twoHoursAgo });
  const longAgo = new Date(Date.now() - 31 * 24 * 3_600_000).toISOString();
  await office.post("tool_started", "builder", { tool: "Read", project: "budget-app", occurredAt: longAgo });

  await page.getByRole("tab", { name: "Projects" }).click();
  const card = page.locator("ul.projects > li", {
    has: page.getByRole("heading", { level: 3, name: "parks-and-recs" }),
  });
  await expect(card).toContainText("Last work 2 h ago");
  await expect(card).toContainText("Nobody working here right now");
  // Past 30 days the office forgets a project.
  await expect(page.getByRole("heading", { level: 3, name: "budget-app" })).toHaveCount(0);
  await page.screenshot({ path: "design-shots/desktop-projects-remembered.png" });
});

test("Work with no project name shows as Other work, and you can name it yourself", async ({ page }) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  await office.post("tool_started", "builder", { tool: "Read", project: "unknown" });

  await page.getByRole("tab", { name: "Projects" }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Other work" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "unknown" })).toHaveCount(0);

  await page.getByRole("button", { name: "Rename Other work" }).click();
  await page.getByLabel("Name for Other work").fill("Taxes");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Taxes" })).toBeVisible();
  await page.screenshot({ path: "design-shots/desktop-projects-renamed.png" });

  // The office keeps it: a fresh window shows the same name, and "Other work" is gone.
  await page.reload();
  await page.getByRole("tab", { name: "Projects" }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Taxes" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "Other work" })).toHaveCount(0);

  // A name another project has is refused, with the reason.
  await page.getByRole("button", { name: "Rename Taxes" }).click();
  await page.getByLabel("Name for Taxes").fill("parks-and-recs");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("alert")).toHaveText("Another project already has that name.");
});
