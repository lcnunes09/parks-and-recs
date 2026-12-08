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

test("the Board switches to a Teammates view with a count line, extras and a held thread", async ({
  page,
}) => {
  await open(page);
  // Two builders: the second is a hired extra. One thread names no role.
  await thread("tm-build-1", "Builder: Teammates view one", { project: "teammates-demo" });
  await thread("tm-build-2", "Builder: Teammates view two", { project: "teammates-demo" });
  await thread("tm-none", "Untitled thread", { project: "teammates-demo" });

  await page.getByRole("tab", { name: "Board" }).click();
  await page.getByRole("button", { name: "Teammates", exact: true }).click();

  await expect(page.getByRole("button", { name: "Teammates", pressed: true })).toBeVisible();
  await expect(page.locator(".teammate-count")).toContainText(/teammates · 1 extra/);
  await expect(page.getByText("Builder, extra")).toBeVisible();
  await expect(page.getByText("No role yet · held here")).toBeVisible();
  await page.screenshot({ path: "design-shots/desktop-board-teammates.png" });

  // Every teammate shows a face, and a tap opens the card as in the office.
  await expect(page.locator("table.teammates .avatar").first()).toBeVisible();
  await page.getByRole("button", { name: "Leo", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Leo" })).toBeVisible();
  await page.keyboard.press("Escape");

  // The phone: one card per teammate, the same five tabs.
  await page.setViewportSize({ width: 390, height: 800 });
  await expect(page.locator("table.teammates thead")).toBeHidden();
  await expect(page.getByRole("tab")).toHaveCount(5);
  await page.screenshot({ path: "design-shots/phone-board-teammates.png", fullPage: true });
  await page.setViewportSize({ width: 1280, height: 720 });

  // Back to Threads: today's Board, with no sixth tab added.
  await page.getByRole("button", { name: "Threads", exact: true }).click();
  await expect(page.getByRole("tab")).toHaveCount(5);
});
