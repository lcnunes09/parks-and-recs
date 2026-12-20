import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

const office = new TestOffice();
const HOUR = 3_600_000;

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

async function open(page: Page): Promise<void> {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
}

test("an ask with no news for 4 hours goes to the Archive and out of the count; a fresh one stays", async ({
  page,
}) => {
  await open(page);
  const old = new Date(Date.now() - 5 * HOUR).toISOString();
  await office.post("needs_attention", "reviewer", {
    sessionId: "archive-old",
    sessionName: "Reviewer: Check the old change",
    project: "archive-demo",
    occurredAt: old,
  });
  await office.post("needs_attention", "builder", {
    sessionId: "archive-fresh",
    sessionName: "Builder: Fix the fresh thing",
    project: "archive-demo",
  });

  await expect(page.getByRole("status")).toHaveText(/1 needs you/);
  const archive = page.getByRole("region", { name: "Archive", exact: true });
  await expect(archive).toBeVisible();
  await expect(archive.getByRole("button")).toContainText("1");
  await expect(page).toHaveTitle(/^\(1\) /);

  await archive.getByRole("button", { name: /Archive/ }).click();
  await expect(archive).toContainText("Check the old change");
  await expect(archive).toContainText("No news for 4 hours");
  await expect(archive).toContainText("Was: ");
  await expect(archive).toContainText("Work that no longer needs you");
  // Chat agrees with the header: only the live ask keeps its orange bar.
  await expect(page.locator(".msg.needs")).toHaveCount(1);
  // Looking inside changes no count, and there is nothing to clear by hand.
  await expect(page.getByRole("status")).toHaveText(/1 needs you/);
  await expect(page.getByRole("button", { name: /clear|dismiss/i })).toHaveCount(0);
  await page.screenshot({ path: "design-shots/desktop-archive.png" });

  // The old thread speaks again: it leaves the Archive and counts at once.
  await office.post("prompt_received", "reviewer", {
    sessionId: "archive-old",
    sessionName: "Reviewer: Check the old change",
    project: "archive-demo",
  });
  await expect(archive).toBeHidden();
});
