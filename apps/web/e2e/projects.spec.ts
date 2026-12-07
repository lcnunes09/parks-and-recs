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
  const card = page.getByRole("heading", { level: 3, name: "parks-and-recs" }).locator("..");
  await expect(card).toContainText("Last work 2 h ago");
  await expect(card).toContainText("Nobody working here right now");
  // Past 30 days the office forgets a project.
  await expect(page.getByRole("heading", { level: 3, name: "budget-app" })).toHaveCount(0);
  await page.screenshot({ path: "design-shots/desktop-projects-remembered.png" });
});
