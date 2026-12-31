import { expect, test, type Page } from "@playwright/test";
import { SLOW, TestOffice } from "./office.ts";

/**
 * End-to-end test for hire-cards-and-local-introduction (task 6.1):
 *   1. Local introduction via POST /hires with OFFICE_TOKEN
 *   2. Waiting row appears in two browser windows
 *   3. Rename and Hire in window 1
 *   4. Desk / Teammates row shows "New" ("New, has not reported yet") in both windows
 *   5. First real report clears "New" in both windows
 *   6. Let go with confirmation removes teammate and frees desk in both windows
 */
const office = new TestOffice();

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

async function introduce(payload: Record<string, unknown>): Promise<void> {
  const response = await fetch(`http://127.0.0.1:${String(office.port)}/hires`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${office.key}`,
    },
    body: JSON.stringify(payload),
  });
  if (response.status !== 202) {
    throw new Error(`POST /hires failed with ${String(response.status)}: ${await response.text()}`);
  }
}

async function openOffice(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status").first()).toBeVisible({ timeout: SLOW });
}

test("local introduction -> two windows -> rename & hire -> New -> first report clears New -> let go", async ({
  browser,
}) => {
  const context1 = await browser.newContext();
  const context2 = await browser.newContext();
  const win1 = await context1.newPage();
  const win2 = await context2.newPage();

  try {
    await Promise.all([openOffice(win1), openOffice(win2)]);

    // 1. Local introduction via POST /hires with OFFICE_TOKEN
    await introduce({
      agentId: "sonctka-playtester",
      name: "Playtester",
      title: "Game QA helper",
      role: "Plays builds and logs bugs",
      project: "sonctka-plays",
      runsOn: "local",
      model: "claude-sonnet-4-6",
    });

    // 2. Waiting row appears in both browser windows
    for (const win of [win1, win2]) {
      const group = win.locator("section.hire-rows-group");
      await expect(group).toBeVisible({ timeout: SLOW });
      await expect(group).toContainText("Playtester");
      await expect(group).toContainText("Needs you");
    }

    // 3. Rename & Hire in window 1
    await win1.locator("section.hire-rows-group").getByRole("button", { name: "Review and hire" }).click();
    const hireCard = win1.locator(".hire-card");
    await expect(hireCard).toBeVisible();
    await hireCard.getByLabel("Name in your office").fill("Sonctka Plays");
    await hireCard.getByRole("button", { name: "Hire Sonctka Plays" }).click();
    await expect(hireCard).toBeHidden({ timeout: SLOW });

    // Waiting row disappears in both windows
    for (const win of [win1, win2]) {
      await expect(win.locator("section.hire-rows-group")).toHaveCount(0, { timeout: SLOW });
    }

    // 4. Desk / Teammates row shows "New" ("New, has not reported yet") in both windows
    for (const win of [win1, win2]) {
      await win.getByRole("tab", { name: "Board", exact: true }).click();
      await win.getByRole("button", { name: "Teammates", exact: true }).click();
      const row = win.locator("table.teammates tbody tr", { hasText: "Sonctka Plays" });
      await expect(row).toBeVisible({ timeout: SLOW });
      await expect(row.locator(".pill-new")).toHaveText("New");
      await expect(row).toContainText("New, has not reported yet");
    }

    // 5. First real report clears "New" in both windows
    await office.post("session_started", "sonctka-playtester");
    for (const win of [win1, win2]) {
      const row = win.locator("table.teammates tbody tr", { hasText: "Sonctka Plays" });
      await expect(row.locator(".pill-new")).toHaveCount(0, { timeout: SLOW });
      await expect(row).not.toContainText("New, has not reported yet");
    }

    // 6. Let go with confirmation removes teammate and frees desk in both windows
    await win1
      .locator("table.teammates tbody tr", { hasText: "Sonctka Plays" })
      .getByRole("button", { name: "Sonctka Plays" })
      .click();
    const card = win1.locator(".agent-card");
    await expect(card).toBeVisible();
    await card.getByRole("button", { name: "Let go" }).click();
    const confirm = card.getByRole("alertdialog");
    await expect(confirm).toBeVisible();
    await expect(confirm).toContainText("Let go of Sonctka Plays?");

    // Cancel leaves the teammate in place
    await confirm.getByRole("button", { name: "Cancel" }).click();
    await expect(confirm).toBeHidden();
    await expect(win1.locator("table.teammates tbody tr", { hasText: "Sonctka Plays" })).toBeVisible();

    // Confirmed "Yes, let go" removes teammate in both windows
    await card.getByRole("button", { name: "Let go" }).click();
    await card.getByRole("alertdialog").getByRole("button", { name: "Yes, let go" }).click();
    await expect(card).toBeHidden({ timeout: SLOW });

    for (const win of [win1, win2]) {
      await expect(win.locator("table.teammates tbody tr", { hasText: "Sonctka Plays" })).toHaveCount(0, {
        timeout: SLOW,
      });
    }
  } finally {
    await context1.close();
    await context2.close();
  }
});
