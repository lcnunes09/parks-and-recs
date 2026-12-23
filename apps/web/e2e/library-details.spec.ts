import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

/** The library cards sit in the window, and the pop-up fits it with its Close button in reach, on desktop and phone. */
for (const size of [
  { name: "desktop", width: 1280, height: 720 },
  { name: "short desktop window", width: 1280, height: 420 },
  { name: "phone", width: 390, height: 700 },
]) {
  test(`The agent library cards and pop-up fit a ${size.name} window`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`${office.address}#key=${office.key}`);
    await expect(page.getByRole("status")).toBeVisible();
    await page.getByRole("tab", { name: "Board" }).click();
    await page.getByRole("button", { name: "Details", exact: true }).click();

    const openers = page.getByRole("button", { name: /^Details for / });
    await expect(openers.first()).toBeVisible();
    // Every card is inside the window's width: none piles up at the corner or runs off the left edge.
    for (const card of await page.locator(".library-card").all()) {
      const box = await card.boundingBox();
      if (box === null) throw new Error("A card has no box");
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(size.width);
    }

    await openers.first().click();
    const popup = page.getByRole("dialog");
    await expect(popup).toBeVisible();
    const box = await popup.boundingBox();
    if (box === null) throw new Error("The pop-up has no box");
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);

    const close = popup.getByRole("button", { name: "Close" });
    await expect(close).toBeVisible();
    const closeBox = await close.boundingBox();
    if (closeBox === null) throw new Error("Close has no box");
    expect(closeBox.y + closeBox.height).toBeLessThanOrEqual(size.height);
    await close.click();
    await expect(popup).toBeHidden();
  });
}
