import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * A long thread title stays inside the Chat sentence ("Started Build in <title>") and wraps there, as drawn, and a
 * title of more than 80 characters is shortened, not shown as an untitled thread. A unit test cannot see layout.
 */
const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

test("A long title starts on the line of its sentence, and a title over 80 characters is shortened", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const long = `Builder: ${"Make the export button work on Safari and the older tablets ".repeat(2)}and then some`;
  expect(long.length).toBeGreaterThan(80);
  await office.post("prompt_received", "builder", { sessionId: "long-title", sessionName: long });

  const tag = page.getByRole("region", { name: "Office chat" }).locator(".thread-tag").first();
  await expect(tag).toBeVisible();
  await expect(tag).toContainText("Make the export button");
  await expect(tag).toContainText("…");
  // The panel never calls it untitled either.
  await expect(page.getByRole("complementary", { name: "Threads" })).not.toContainText("Untitled thread");

  // The tag's first line sits on the same line as the words before it, not on a line of its own.
  const lines = await tag.evaluate((el) => {
    const words = el.parentElement;
    const before = words?.getBoundingClientRect();
    const first = el.getClientRects()[0];
    return { sentenceTop: before?.top ?? 0, tagTop: first?.top ?? 0, tagLines: el.getClientRects().length };
  });
  expect(Math.abs(lines.tagTop - lines.sentenceTop)).toBeLessThan(6);
  await page.screenshot({ path: "design-shots/desktop-chat-long-title.png" });
});
