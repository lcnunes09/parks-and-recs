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

test("On a phone the folded Chat is one full-width row: its title, the newest line and what is new", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const mine = {
    sessionId: "phone-chat",
    sessionName: "Builder: Fold the chat on a phone",
    project: "phone",
  };

  const chat = page.getByRole("region", { name: "Office chat" });
  const fold = chat.getByRole("button", { name: /^Chat/ });
  // Chat is open at the start (Free is the folded one); a tap on the Free row folds it to the bar. Lines that arrive
  // after that are the ones the bar counts.
  await expect(fold).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("region", { name: "Free" }).getByRole("button", { name: /free/ }).click();
  await expect(fold).toHaveAttribute("aria-expanded", "false");
  await office.post("prompt_received", "builder", mine);
  await expect(chat.getByText(/\d+ new|^\d+$/).first()).toBeVisible();
  await page.screenshot({ path: "design-shots/phone-chat-folded.png" });

  const [bar, card] = await Promise.all([fold.boundingBox(), chat.boundingBox()]);
  expect(bar !== null && card !== null).toBe(true);
  if (bar === null || card === null) return;
  // One bar across the card, tall enough to tap, with the count at its right edge, before the arrow.
  expect(bar.width).toBeGreaterThan(card.width - 24);
  expect(bar.height).toBeGreaterThanOrEqual(44);
  const count = await chat.locator(".count, .fold-count, [aria-label$='new']").first().boundingBox();
  expect(count !== null && count.x + count.width > bar.x + bar.width - 40).toBe(true);
  // Nothing wider than the screen.
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("On a phone in dark mode the folded Chat's new-lines count is readable (contrast of at least 4.5 to 1)", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const mine = { sessionId: "phone-dark", sessionName: "Builder: Count in the dark", project: "phone" };
  await page.getByRole("region", { name: "Free" }).getByRole("button", { name: /free/ }).click();
  await office.post("session_finished", "qa-tester", mine);
  await office.post("prompt_received", "qa-tester", mine);
  const count = page.getByRole("region", { name: "Office chat" }).locator(".count");
  await expect(count).toBeVisible();
  const ratio = await count.evaluate((el) => {
    const channels = (rgb: string) => (rgb.match(/[\d.]+/g) ?? []).map(Number);
    const luminance = (rgb: string) => {
      const [r = 0, g = 0, b = 0] = channels(rgb).map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const style = getComputedStyle(el);
    const [a, b] = [luminance(style.color), luminance(style.backgroundColor)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
  expect(ratio).toBeGreaterThanOrEqual(4.5);
});
