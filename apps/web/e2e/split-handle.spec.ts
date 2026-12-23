import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * The draggable split between Threads and Chat (resize-threads-chat-split), in a real browser at three window sizes,
 * light and dark. Its own office, so the threads and chat hold exactly what this file makes.
 */
const office = new TestOffice();
const IDS = ["generalist", "spec-writer", "ux-designer", "reviewer", "qa-tester", "release-keeper"];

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

const handle = (page: Page) => page.getByRole("separator", { name: "Resize Threads and Chat" });
const free = (page: Page) => page.getByRole("region", { name: "Free" });
const freeRow = (page: Page) => free(page).getByRole("button", { name: /free/ });

/**
 * Six busy threads, the same six every time. Each test calls this on the one shared office, and with no limit on
 * extra teammates new threads would pile up from one test to the next and change what a later test measures.
 */
async function busy(): Promise<void> {
  for (const [index, id] of IDS.entries()) {
    await office.post("prompt_received", id, {
      sessionId: `split-${String(index + 1)}`,
      sessionName: `Builder: Split check ${String(index + 1)}`,
    });
  }
}

/** The boxes of the column's parts, measured in the page. */
function measure(page: Page) {
  return page.evaluate(() => {
    const height = (selector: string) =>
      document.querySelector(selector)?.getBoundingClientRect().height ?? 0;
    const side = document.querySelector<HTMLElement>(".side");
    return {
      threads: height(".threads-panel"),
      handle: height(".split-handle"),
      free: height("[data-part='free']"),
      chat: height("[data-part='chat']"),
      // Chat's smallest size is what it measures for its header, filters and newest two messages (170px if unmeasured).
      chatMin:
        Number.parseFloat(
          document.querySelector<HTMLElement>("[data-part='chat']")?.style.getPropertyValue("--strip-min") ??
            "",
        ) || 170,
      column: side?.clientHeight ?? 0,
      scrolls: side !== null && side.scrollHeight > side.clientHeight + 1,
    };
  });
}

/**
 * The column's measurements once they have stopped changing. Chat measures its own smallest size a moment after a
 * layout change, which can move Threads by a few pixels when the split sits at a limit, so a snapshot taken right
 * after a key press can be stale.
 */
async function settled(page: Page) {
  let last = await measure(page);
  for (let i = 0; i < 40; i += 1) {
    await page.waitForTimeout(50);
    const next = await measure(page);
    if (next.threads === last.threads && next.chat === last.chat && next.handle === last.handle) return next;
    last = next;
  }
  throw new Error("the column never stopped moving");
}

/** Drag the handle's centre by `dy` pixels with the mouse. */
async function drag(page: Page, dy: number): Promise<void> {
  const box = await handle(page).boundingBox();
  if (!box) throw new Error("no handle");
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy / 2);
  await page.mouse.move(x, y + dy);
  await page.mouse.up();
}

for (const scheme of ["light", "dark"] as const) {
  for (const [name, width, height] of [
    ["desktop", 1440, 900],
    ["laptop-short", 1280, 600],
  ] as const) {
    test.describe(`${scheme} ${name} (${String(width)}x${String(height)})`, () => {
      test.use({ viewport: { width, height }, colorScheme: scheme });

      test("starts at 60 / 40 with a visible 16px handle; the parts fill the column", async ({ page }) => {
        await open(page);
        await busy();
        await expect(handle(page)).toBeVisible();
        const size = await measure(page);
        expect(Math.round(size.handle)).toBe(16);
        expect(size.scrolls).toBe(false);
        const room = size.threads + size.chat;
        expect(Math.abs(size.threads / room - 0.6)).toBeLessThan(0.02);
        expect(Math.round(size.free)).toBe(44);
        expect(Math.round(size.threads + size.handle + size.free + size.chat)).toBeLessThanOrEqual(
          size.column,
        );
        await page.screenshot({ path: `design-shots/split-${scheme}-${name}-start.png` });
      });

      test("dragging moves both parts equally, stops at the floors, and Escape puts it back", async ({
        page,
      }) => {
        await open(page);
        await busy();
        const before = await measure(page);
        await drag(page, -30);
        const after = await measure(page);
        expect(Math.round(before.threads - after.threads)).toBe(30);
        expect(Math.round(after.chat - before.chat)).toBe(30);
        await page.screenshot({ path: `design-shots/split-${scheme}-${name}-moved.png` });

        await drag(page, 2000);
        const low = await measure(page);
        expect(Math.round(low.chat)).toBeGreaterThanOrEqual(Math.floor(low.chatMin));
        await expect(handle(page)).toContainText("Chat is at its smallest");
        await page.screenshot({ path: `design-shots/split-${scheme}-${name}-chat-floor.png` });
        await drag(page, -3000);
        const top = await measure(page);
        expect(Math.round(top.threads)).toBe(110);
        await expect(handle(page)).toContainText("Threads is at its smallest");

        // Escape in the middle of a drag. Start well away from both limits: in a short window the default sits on
        // Chat's floor, and Chat's own measured smallest size can shift by a few pixels while it is dragged bigger, so
        // a position on the floor is not one fixed height. Mid-way it is.
        await handle(page).press("Home");
        await handle(page).press("Shift+ArrowDown");
        await handle(page).press("Shift+ArrowDown");
        const reset = await settled(page);
        const box = await handle(page).boundingBox();
        if (!box) throw new Error("no handle");
        await page.mouse.move(box.x + 20, box.y + 8);
        await page.mouse.down();
        await page.mouse.move(box.x + 20, box.y - 32);
        await expect(handle(page)).toContainText(/Threads \d+% · Chat \d+%/);
        await page.screenshot({ path: `design-shots/split-${scheme}-${name}-dragging.png` });
        await page.keyboard.press("Escape");
        await page.mouse.up();
        // Back where the drag began, once the column has settled again.
        const back = await settled(page);
        expect(Math.round(back.threads)).toBe(Math.round(reset.threads));
      });

      test("keyboard: arrows, Shift, Home, End; Enter resets; the readout shows with focus", async ({
        page,
      }) => {
        await open(page);
        await busy();
        const start = await measure(page);
        await handle(page).focus();
        await page.keyboard.press("Tab"); // leaves it, then comes back
        await page.keyboard.press("Shift+Tab");
        await expect(handle(page)).toBeFocused();
        // Start from the smallest Threads, which always has room to grow (in a short window the default sits at the
        // Chat floor). A step goes through the share and back to pixels, so allow a pixel of rounding.
        await page.keyboard.press("Home");
        const home = await measure(page);
        expect(Math.round(home.threads)).toBe(110);
        await page.keyboard.press("ArrowDown");
        expect(Math.abs((await measure(page)).threads - (home.threads + 16))).toBeLessThanOrEqual(1);
        await page.keyboard.press("Shift+ArrowDown");
        expect(Math.abs((await measure(page)).threads - (home.threads + 80))).toBeLessThanOrEqual(2);
        await page.keyboard.press("Shift+ArrowUp");
        expect(Math.abs((await measure(page)).threads - (home.threads + 16))).toBeLessThanOrEqual(2);
        await page.keyboard.press("End");
        const end = await measure(page);
        expect(Math.round(end.chat)).toBeGreaterThanOrEqual(Math.floor(end.chatMin));
        await page.keyboard.press("Enter");
        expect(Math.abs((await measure(page)).threads - start.threads)).toBeLessThanOrEqual(1);
        await expect(handle(page)).toHaveAttribute("aria-valuenow", /^\d+$/);
        await page.screenshot({ path: `design-shots/split-${scheme}-${name}-focus.png` });
      });

      test("remembered across a reload, reset by double-click, and Free keeps the share", async ({
        page,
      }) => {
        await open(page);
        await busy();
        const start = await measure(page);
        await drag(page, 40);
        const moved = await measure(page);
        await page.reload();
        await expect(page.getByRole("status")).toBeVisible();
        await expect
          .poll(async () => Math.round((await measure(page)).threads))
          .toBe(Math.round(moved.threads));

        await freeRow(page).click();
        await expect(freeRow(page)).toHaveAttribute("aria-expanded", "true");
        const swapped = await measure(page);
        expect(Math.round(swapped.threads)).toBe(Math.round(moved.threads));
        expect(swapped.scrolls).toBe(false);
        await expect(handle(page)).toHaveAttribute("aria-valuetext", /Free/);

        await handle(page).dblclick();
        await expect
          .poll(async () => Math.round((await measure(page)).threads))
          .toBe(Math.round(start.threads));
        await page.reload();
        await expect(page.getByRole("status")).toBeVisible();
        await expect
          .poll(async () => Math.round((await measure(page)).threads))
          .toBe(Math.round(start.threads));
      });

      test("a thread waiting on you does not move the split", async ({ page }) => {
        await open(page);
        const before = await measure(page);
        await office.post("approval_requested", "reviewer", { tool: "Bash" });
        await expect(
          page
            .getByRole("complementary", { name: "Threads" })
            .getByText(/Allow this action/)
            .first(),
        ).toBeVisible();
        expect(Math.round((await measure(page)).threads)).toBe(Math.round(before.threads));
      });
    });
  }
}

test.describe("a very short window", () => {
  test.use({ viewport: { width: 1280, height: 330 } });

  test("has no handle; the smallest sizes decide and the column scrolls", async ({ page }) => {
    await open(page);
    await expect(handle(page)).toHaveCount(0);
    const size = await measure(page);
    expect(Math.round(size.threads)).toBe(110);
    expect(size.scrolls).toBe(true);
  });
});

for (const scheme of ["light", "dark"] as const) {
  test.describe(`${scheme} phone (390x844)`, () => {
    test.use({ viewport: { width: 390, height: 844 }, colorScheme: scheme, hasTouch: true });

    test("the handle row is 44px, always visible, and only it takes the touch", async ({ page }) => {
      await open(page);
      await busy();
      await expect(handle(page)).toBeVisible();
      const size = await measure(page);
      expect(Math.round(size.handle)).toBe(44);
      expect(await handle(page).evaluate((el) => getComputedStyle(el).touchAction)).toBe("none");
      expect(await page.locator(".threads-body").evaluate((el) => getComputedStyle(el).touchAction)).not.toBe(
        "none",
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: `design-shots/split-${scheme}-phone-start.png` });
    });

    test("dragging with a finger moves the boundary; a double-tap resets it", async ({ page }) => {
      await open(page);
      await busy();
      const before = await measure(page);
      const box = await handle(page).boundingBox();
      if (!box) throw new Error("no handle");
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      const client = await page.context().newCDPSession(page);
      const touch = (type: "touchStart" | "touchMove" | "touchEnd", ty: number) =>
        client.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: type === "touchEnd" ? [] : [{ x, y: ty }],
        });
      await touch("touchStart", y);
      await touch("touchMove", y + 20);
      await touch("touchMove", y + 40);
      await page.screenshot({ path: `design-shots/split-${scheme}-phone-dragging.png` });
      await touch("touchEnd", y + 40);
      const moved = await measure(page);
      expect(Math.round(moved.threads - before.threads)).toBe(40);

      const spot = await handle(page).boundingBox();
      if (!spot) throw new Error("no handle");
      // Two taps count as a double-tap only when they land within 400 ms of each other. Each tap here is a separate
      // round trip to the browser, so on a busy machine (several browser groups running together) the gap can run
      // past that and the pair is read as two single taps. So the pair is sent again until the reset shows, which is
      // safe: a lone tap changes nothing, and a reset clears the first tap so a retry cannot pair with an old one.
      await expect(async () => {
        await page.touchscreen.tap(spot.x + spot.width / 2, spot.y + spot.height / 2);
        await page.touchscreen.tap(spot.x + spot.width / 2, spot.y + spot.height / 2);
        expect(Math.round((await measure(page)).threads)).toBe(Math.round(before.threads));
      }).toPass({ timeout: 15_000 });
    });
  });
}
