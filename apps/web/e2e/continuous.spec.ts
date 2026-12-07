import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * One continuous office (continuous-office): the office runs life, so a refresh and a second tab show the same
 * day. The office's day is pinned (10:00, a fixed seed; see office.ts), and at that moment Rosa is having a coffee
 * at the café, so the test can read where she is from her card instead of from 3D pixels.
 */
const office = new TestOffice();

test.describe.configure({ timeout: 90_000 });

test.beforeAll(async () => {
  await office.start();
  await office.post("tool_started", "builder", { tool: "Edit", project: "website" });
});

test.afterAll(async () => {
  await office.remove();
});

async function open(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toHaveText(/working/);
}

/** Where a teammate's card says they are, such as "At the café". */
async function placeOf(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Team" }).getByRole("button", { name }).click();
  const card = page.getByRole("dialog", { name });
  // The card's "Where" line.
  const place = card.locator("dt", { hasText: /^Where$/ }).locator("xpath=following-sibling::dd[1]");
  await expect(place).toBeVisible();
  const words = await place.innerText();
  await page.keyboard.press("Escape");
  return words;
}

test("A refresh: Rosa is still at the café and the chat keeps its lines, not everyone back at their desks", async ({
  page,
}) => {
  await open(page);
  const before = await placeOf(page, "Rosa");
  expect(before).toBe("At the café");
  const chat = page.getByRole("region", { name: "Office chat" });
  await expect(chat).toContainText("Editing a file");

  await page.reload();
  await expect(page.getByRole("status")).toHaveText(/working/);

  expect(await placeOf(page, "Rosa")).toBe(before);
  await expect(chat).toContainText("Editing a file");
});

test("Two tabs: both show the same day, and you walk in both when you click in one", async ({ context }) => {
  const first = await context.newPage();
  const second = await context.newPage();
  await open(first);
  await open(second);

  expect(await placeOf(second, "Rosa")).toBe(await placeOf(first, "Rosa"));

  // You walk: Walk to: Café in the first tab…
  await first.getByRole("button", { name: /^You/ }).click();
  await first
    .getByRole("dialog", { name: "You" })
    .getByRole("group", { name: "Walk to" })
    .getByRole("button", { name: "Café" })
    .click();

  // …and the second tab shows you on your way there too.
  await second.getByRole("button", { name: /^You/ }).click();
  await expect(second.getByRole("dialog", { name: "You" })).toContainText(/(Walking to|At) the café/, {
    timeout: 5_000,
  });
});
