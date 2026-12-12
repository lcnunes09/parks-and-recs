import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

/** Its own office, so the folded count is exactly what this test makes. */
const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

test.use({ viewport: { width: 390, height: 844 } });

test("On a phone the folded Chat is one full-width bar: its title on the left, what is new on the right", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const mine = {
    sessionId: "phone-chat",
    sessionName: "Builder: Fold the chat on a phone",
    project: "phone",
  };
  await office.post("prompt_received", "builder", mine);

  const chat = page.getByRole("region", { name: "Office chat" });
  const fold = chat.getByRole("button", { name: /^Chat/ });
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await expect(chat.getByText(/\d+ new|^\d+$/).first()).toBeVisible();
  await page.screenshot({ path: "design-shots/phone-chat-folded.png" });

  const [bar, card] = await Promise.all([fold.boundingBox(), chat.boundingBox()]);
  expect(bar !== null && card !== null).toBe(true);
  if (bar === null || card === null) return;
  // One bar across the card, tall enough to tap, with the count pushed to its right edge.
  expect(bar.width).toBeGreaterThan(card.width - 24);
  expect(bar.height).toBeGreaterThanOrEqual(40);
  const count = await chat.locator(".count, .fold-count, [aria-label$='new']").first().boundingBox();
  expect(count !== null && count.x + count.width > bar.x + bar.width - 24).toBe(true);
  // Nothing wider than the screen.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
