import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

const office = new TestOffice();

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

/** A thread the way the reporter sends it: on the main teammate, with its role in the title. */
const thread = (sessionId: string, sessionName: string, extra: Record<string, string> = {}) =>
  office.post("prompt_received", "generalist", { sessionId, sessionName, ...extra });

test("the Board switches to a Teammates view with a count line, an extra for every busy thread and a held thread", async ({
  page,
}) => {
  await open(page);
  // Builder threads: the first sits with Leo and every other one gets a hired extra, so nobody waits in line (the
  // office sets no limit). One more thread names no role.
  await thread("tm-build-1", "Builder: Teammates view one", { project: "teammates-demo" });
  await thread("tm-build-2", "Builder: Teammates view two", { project: "teammates-demo" });
  await thread("tm-none", "Untitled thread", { project: "teammates-demo" });
  for (const n of [3, 4, 5, 6]) await thread(`tm-build-${String(n)}`, `Builder: Teammates view ${String(n)}`);

  await page.getByRole("tab", { name: "Board" }).click();
  await page.getByRole("button", { name: "Teammates", exact: true }).click();

  await expect(page.getByRole("button", { name: "Teammates", pressed: true })).toBeVisible();
  await expect(page.locator(".teammate-count")).toContainText(/teammates · 5 extras/);
  await expect(page.locator(".teammate-count")).not.toContainText("waiting in line");
  await expect(page.getByRole("tabpanel", { name: "Board" }).getByText(/first in line$/)).toHaveCount(0);
  await expect(
    page.getByRole("tabpanel", { name: "Board" }).getByText("Extra Builder").first(),
  ).toBeVisible();
  await expect(page.getByText("No role yet · held here")).toBeVisible();
  // Tall enough to show the whole table and the rows for the extras and the thread with no role.
  await page.setViewportSize({ width: 1280, height: 1250 });
  await page.screenshot({ path: "design-shots/desktop-board-teammates.png" });
  await page.setViewportSize({ width: 1280, height: 720 });

  // Every teammate shows a face, and a tap opens the card as in the office.
  await expect(page.locator("table.teammates .avatar").first()).toBeVisible();
  await page.getByRole("button", { name: "Leo", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Leo" })).toBeVisible();
  await page.keyboard.press("Escape");

  // The phone: one card per teammate, the same six tabs.
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.locator("table.teammates thead")).toBeHidden();
  await expect(page.getByRole("tab")).toHaveCount(6);
  await page.screenshot({ path: "design-shots/phone-board-teammates.png", fullPage: true });
  await page.setViewportSize({ width: 1280, height: 720 });

  // Back to Threads: today's Board, with no extra tab added.
  await page.getByRole("button", { name: "Threads", exact: true }).click();
  await expect(page.getByRole("tab")).toHaveCount(6);
});
