import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

/**
 * A card taller than the window fits inside it. Its header (face, name, role, status, close) stays in view while
 * only the body scrolls (agent-card-header, section 32).
 */
for (const size of [
  { name: "short desktop window", width: 1280, height: 420, phone: false },
  { name: "phone", width: 390, height: 600, phone: true },
]) {
  test(`The agent card fits a ${size.name}, keeps its header and scrolls inside its body`, async ({
    page,
  }) => {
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
    // The whole card, name at the top included, is inside the window (a phone sheet is at most 85% tall).
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(size.height);
    if (!size.phone) {
      // On a computer the card starts below the row of views.
      const bar = await page.getByRole("tablist").first().boundingBox();
      if (bar === null) throw new Error("The row of views has no box");
      expect(box.y).toBeGreaterThanOrEqual(bar.y + bar.height);
    }
    if (size.phone) expect(box.height).toBeLessThanOrEqual(size.height * 0.85 + 1);

    const body = card.locator(".card-body");
    const head = card.locator(".card-head");
    expect(await body.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
    expect(await body.evaluate((el) => getComputedStyle(el).overflowY)).toBe("auto");
    // The card itself does not scroll, and a fade shows while more is below.
    expect(await card.evaluate((el) => getComputedStyle(el).overflowY)).not.toBe("auto");
    await expect(card.locator(".card-fade")).toBeVisible();

    await body.evaluate((el) => {
      el.scrollTop = el.scrollHeight;
    });
    expect(await body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    // Scrolled to the bottom: the header is still there, with the name and close button, and the fade is gone.
    await expect(head).toBeInViewport();
    await expect(head.getByRole("heading", { name: "Leo" })).toBeInViewport();
    await expect(head.getByRole("button", { name: "Close teammate card" })).toBeInViewport();
    await expect(card.locator(".card-fade")).toHaveCount(0);
    await expect(head).toHaveClass(/scrolled/);
  });
}

test("Escape closes the card and the body scrolls with the arrow keys", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 420 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  await office.post("prompt_received", "builder", { sessionId: "card-keys", sessionName: "Builder: Keys" });
  await page.getByRole("button", { name: "Leo", exact: true }).locator("visible=true").first().click();
  const card = page.getByRole("dialog", { name: "Leo" });
  await expect(card).toBeVisible();
  const body = card.locator(".card-body");
  // The body joins the keyboard's path once the card knows it has more to show.
  await expect(body).toHaveAttribute("tabindex", "0");
  await body.focus();
  await expect(body).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  // Keyboard scrolling animates, so wait for it to move.
  await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
});
