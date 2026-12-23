import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

/** A card taller than the window must fit inside it and scroll on its own, so the top and bottom can both be reached. */
for (const size of [
  { name: "short desktop window", width: 1280, height: 420 },
  { name: "phone", width: 390, height: 600 },
]) {
  test(`The agent card fits a ${size.name} and scrolls inside itself`, async ({ page }) => {
    await page.setViewportSize({ width: size.width, height: size.height });
    await page.goto(`${office.address}#key=${office.key}`);
    await expect(page.getByRole("status")).toBeVisible();
    await office.post("prompt_received", "builder", {
      sessionId: "card-scroll",
      sessionName: "Builder: A card that is taller than the window",
    });
    // On a phone the working rows start folded; open them as you would.
    const folded = page.getByRole("button", { name: /more, folded/ });
    if (await folded.isVisible()) await folded.click();
    await page.getByRole("button", { name: "Leo", exact: true }).locator("visible=true").first().click();
    const card = page.getByRole("dialog", { name: "Leo" });
    await expect(card).toBeVisible();

    const box = await card.boundingBox();
    if (box === null) throw new Error("The card has no box");
    // The whole card, name at the top included, is inside the window.
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    // Its content is taller than the card, and the card itself scrolls.
    expect(await card.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    expect(await card.evaluate((el) => getComputedStyle(el).overflowY)).toBe("auto");
    await card.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    expect(await card.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  });
}
