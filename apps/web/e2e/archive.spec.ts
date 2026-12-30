import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

let office: TestOffice;
const HOUR = 3_600_000;

// A fresh office for each case: a thread that answered and then went quiet leaves for the Archive after STALE_ANSWER_MS (2 minutes),
// so the first case's threads would otherwise age into the second case's Archive (clear-stale-rows).
test.beforeEach(async () => {
  office = new TestOffice();
  await office.start();
});

test.afterEach(async () => {
  await office.remove();
});

async function open(page: Page): Promise<void> {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
}

/**
 * The browser's clock is pinned, so the heading never depends on when CI runs: at 00:30 an ask that is
 * 5 hours quiet went quiet the evening before and was archived at 23:30 ("Yesterday"); at midday it was
 * archived this morning ("Today"). The Archive groups by the day a row was archived.
 */
const CLOCKS = [
  { hour: 0.5, heading: "Yesterday" },
  { hour: 12, heading: "Today" },
] as const;

function todayAt(hour: number): Date {
  const at = new Date();
  at.setHours(Math.floor(hour), (hour % 1) * 60, 0, 0);
  return at;
}

for (const { hour, heading } of CLOCKS) {
  test(`an ask with no news for 4 hours goes to the Archive and out of the count; a fresh one stays (clock ${String(hour)}h)`, async ({
    page,
  }) => {
    const now = todayAt(hour);
    await page.clock.setFixedTime(now);
    const id = `archive-${String(hour * 10)}`;
    await open(page);
    const old = new Date(now.getTime() - 5 * HOUR).toISOString();
    await office.post("needs_attention", "reviewer", {
      sessionId: `${id}-old`,
      sessionName: "Reviewer: Check the old change",
      project: `${id}-demo`,
      occurredAt: old,
    });
    await office.post("needs_attention", "builder", {
      sessionId: `${id}-fresh`,
      sessionName: "Builder: Fix the fresh thing",
      project: `${id}-demo`,
      occurredAt: now.toISOString(),
    });

    await expect(page.getByRole("status")).toHaveText(/1 needs you/);
    // The column keeps one quiet link with the count; the tab carries no number.
    const link = page.getByRole("button", { name: /^Archive, 1 item/ });
    await expect(link).toBeVisible();
    await expect(page).toHaveTitle(/^\(1\) /);
    await expect(page.getByRole("tab", { name: "Archive", exact: true })).toBeVisible();

    await link.click();
    const archive = page.getByRole("region", { name: "Archive", exact: true });
    await expect(page.getByRole("tab", { name: "Archive" })).toHaveAttribute("aria-selected", "true");
    await expect(archive).toContainText("Check the old change");
    await expect(archive).toContainText("No news for 4 hours");
    await expect(archive).toContainText("Was: ");
    await expect(archive).toContainText("Work that no longer needs you");
    await expect(archive.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    // Looking inside changes no count, and there is nothing to clear by hand.
    await expect(page).toHaveTitle(/^\(1\) /);
    await expect(page.getByRole("button", { name: "Needs you 1" })).toBeVisible();
    await expect(page.getByRole("button", { name: /clear|dismiss/i })).toHaveCount(0);
    await page.screenshot({ path: "design-shots/desktop-archive.png" });

    // Chat agrees with the header: only the live ask keeps its orange bar.
    await page.getByRole("tab", { name: "Office" }).click();
    await expect(page.locator(".msg.needs")).toHaveCount(1);
    await page.getByRole("button", { name: /^Archive, 1 item/ }).click();

    // The old thread speaks again: it leaves the Archive and counts at once.
    await office.post("prompt_received", "reviewer", {
      sessionId: `${id}-old`,
      sessionName: "Reviewer: Check the old change",
      project: `${id}-demo`,
      occurredAt: new Date(now.getTime() + 60_000).toISOString(),
    });
    await expect(archive).toContainText("Nothing archived");
    await page.getByRole("tab", { name: "Office" }).click();
    await expect(page.getByRole("button", { name: /^Archive, / })).toHaveCount(0);

    // Settle the fresh ask too, so the case ends with nothing waiting.
    await office.post("prompt_received", "builder", {
      sessionId: `${id}-fresh`,
      sessionName: "Builder: Fix the fresh thing",
      project: `${id}-demo`,
      occurredAt: new Date(now.getTime() + 60_000).toISOString(),
    });
  });
}
