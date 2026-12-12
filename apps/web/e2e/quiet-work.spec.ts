import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

/** Its own office, so Sam has no earlier notes: a note dated 12 minutes ago is then his newest (tidy-office-panels). */
const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

test.use({ viewport: { width: 1440, height: 800 } });

test("Quiet work: Sam running a command for 12 minutes with no news says so, and looks hollow", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const twelveMinutesAgo = new Date(Date.now() - 12 * 60_000).toISOString();
  await office.post("tool_started", "generalist", {
    tool: "Bash",
    occurredAt: twelveMinutesAgo,
    sessionId: "quiet-1",
    sessionName: "Generalist: Tidy the notes",
  });

  const row = page
    .getByRole("complementary", { name: "Threads" })
    .locator(".thread-row")
    .filter({ hasText: "Tidy the notes" });
  await expect(row).toContainText("Running a command");
  await expect(row).toContainText(/no news for 1[12] min/i);
  await expect(row).toHaveClass(/quiet/);
  await page.screenshot({ path: "design-shots/desktop-quiet-work.png" });

  await row.getByRole("button", { name: "Sam", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Sam" })).toContainText(/Last news\s*1[12] min ago/);
  await page.screenshot({ path: "design-shots/desktop-quiet-work-card.png" });

  // News arrives again: the words go away.
  await office.post("tool_started", "generalist", {
    tool: "Edit",
    sessionId: "quiet-1",
    sessionName: "Generalist: Tidy the notes",
  });
  await expect(row).not.toContainText(/no news/i);
});
