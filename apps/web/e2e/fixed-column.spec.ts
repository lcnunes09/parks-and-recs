import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * The fixed-height left column (fixed-height-left-column): one box as tall as the window, Threads scrolling inside
 * it, Free and Chat taking turns. Its own office, so the threads and chat hold exactly what this file makes.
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

const free = (page: Page) => page.getByRole("region", { name: "Free" });
const chat = (page: Page) => page.getByRole("region", { name: "Office chat" });
const freeRow = (page: Page) => free(page).getByRole("button", { name: /free/ });
const chatRow = (page: Page) => chat(page).getByRole("button", { name: /^Chat/ });

/** The column's box and the boxes of its parts, measured in the page. */
function measure(page: Page) {
  return page.evaluate(() => {
    const box = (selector: string) => {
      const el = document.querySelector(selector);
      return el === null ? null : el.getBoundingClientRect();
    };
    const side = document.querySelector<HTMLElement>(".side");
    const column = box(".side");
    const threads = box(".threads-panel");
    const freePart = box("[data-part='free']");
    const chatPart = box("[data-part='chat']");
    return {
      window: window.innerHeight,
      top: column?.top ?? 0,
      bottom: column?.bottom ?? 0,
      columnScrolls: side !== null && side.scrollHeight > side.clientHeight + 1,
      threads: threads?.height ?? 0,
      free: freePart?.height ?? 0,
      chat: chatPart?.height ?? 0,
    };
  });
}

/** A step starting, as a new thread, so the chat and the panel have something to show. */
let steps = 0;
async function busy(): Promise<void> {
  for (const id of IDS) {
    steps += 1;
    const thread = { sessionId: `fixed-${steps}`, sessionName: `Builder: Fixed column ${steps}` };
    await office.post("prompt_received", id, thread);
  }
}

for (const [name, width, height] of [
  ["tall", 1440, 1000],
  ["laptop", 1280, 700],
  ["short", 1024, 520],
] as const) {
  test.describe(`${name} window (${String(width)}x${String(height)})`, () => {
    test.use({ viewport: { width, height } });

    test("the column is as tall as the window and does not scroll; Free is folded, Chat open", async ({
      page,
    }) => {
      await open(page);
      await busy();
      await expect(chatRow(page)).toHaveAttribute("aria-expanded", "true");
      await expect(freeRow(page)).toHaveAttribute("aria-expanded", "false");
      const size = await measure(page);
      // Top margin 14 and bottom margin 14: the column runs the window's height.
      expect(Math.round(size.bottom - size.top)).toBe(size.window - 28);
      expect(size.columnScrolls).toBe(false);
      // The folded row is 44px.
      expect(Math.round(size.free)).toBe(44);
      await page.screenshot({ path: `design-shots/fixed-column-${name}-light.png` });
      await page.emulateMedia({ colorScheme: "dark" });
      await page.screenshot({ path: `design-shots/fixed-column-${name}-dark.png` });
    });

    test("tapping a folded row opens it and folds the other; the column keeps its height", async ({
      page,
    }) => {
      await open(page);
      const before = await measure(page);
      await freeRow(page).click();
      await expect(freeRow(page)).toHaveAttribute("aria-expanded", "true");
      await expect(chatRow(page)).toHaveAttribute("aria-expanded", "false");
      const swapped = await measure(page);
      expect(Math.round(swapped.chat)).toBe(44);
      expect(Math.round(swapped.bottom - swapped.top)).toBe(Math.round(before.bottom - before.top));
      expect(swapped.columnScrolls).toBe(false);
      await page.screenshot({ path: `design-shots/fixed-column-${name}-free-open.png` });

      await chatRow(page).click();
      await expect(chatRow(page)).toHaveAttribute("aria-expanded", "true");
      await expect(freeRow(page)).toHaveAttribute("aria-expanded", "false");
    });
  });
}

test.describe("Threads starts at 60% of the room and scrolls inside, whatever waits on you", () => {
  test.use({ viewport: { width: 1440, height: 700 } });

  test("many working threads: Threads stays at 60 / 40 of the room and scrolls inside", async ({ page }) => {
    await open(page);
    await busy();
    const size = await measure(page);
    const column = size.bottom - size.top;
    // The room is what Threads and the open Chat share (the folded Free row and the handle row are not in it).
    expect(Math.abs(size.threads / (size.threads + size.chat) - 0.6)).toBeLessThan(0.02);
    expect(column).toBeGreaterThan(size.threads + size.chat);
    expect(size.columnScrolls).toBe(false);
  });

  test("a thread waits on you while Free is open: Free stays open, the ask shows whole, nothing folds by itself", async ({
    page,
  }) => {
    await open(page);
    await freeRow(page).click();
    await office.post("approval_requested", "reviewer", { tool: "Bash" });
    const panel = page.getByRole("complementary", { name: "Threads" });
    const ask = panel.getByText(/Allow this action/).first();
    await expect(ask).toBeVisible();
    await expect(freeRow(page)).toHaveAttribute("aria-expanded", "true");
    await expect(chatRow(page)).toHaveAttribute("aria-expanded", "false");
    const [row, box] = await Promise.all([ask.boundingBox(), panel.boundingBox()]);
    expect(row && box && row.y >= box.y && row.y + row.height <= box.y + box.height + 1).toBe(true);
    const size = await measure(page);
    expect(size.columnScrolls).toBe(false);
  });

  test("the choice is not remembered: a fresh page starts with Free folded", async ({ page }) => {
    await open(page);
    await freeRow(page).click();
    await page.reload();
    await expect(page.getByRole("status")).toBeVisible();
    await expect(freeRow(page)).toHaveAttribute("aria-expanded", "false");
    await expect(chatRow(page)).toHaveAttribute("aria-expanded", "true");
  });
});

test.describe("phone", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("the same two rows, 44px tall, under the Threads panel; waiting threads stay open", async ({
    page,
  }) => {
    await open(page);
    await office.post("approval_requested", "builder", { tool: "Bash" });
    await expect(
      page
        .getByRole("complementary", { name: "Threads" })
        .getByText(/Allow this action/)
        .first(),
    ).toBeVisible();
    // The others fold under one summary line. The split no longer grows for waiting rows, so the line may sit below
    // the part's edge: Threads scrolls inside itself, and the line is whole once scrolled to.
    const summary = page.getByRole("button", { name: /more, folded/ });
    await summary.scrollIntoViewIfNeeded();
    await expect(summary).toBeVisible();
    const [line, panelBox] = await Promise.all([
      summary.boundingBox(),
      page.getByRole("complementary", { name: "Threads" }).boundingBox(),
    ]);
    expect(line && panelBox && line.y + line.height <= panelBox.y + panelBox.height + 1).toBe(true);
    const size = await measure(page);
    expect(size.columnScrolls).toBe(false);
    expect(Math.round(size.free)).toBe(44);
    await freeRow(page).click();
    const swapped = await measure(page);
    expect(Math.round(swapped.chat)).toBe(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: "design-shots/fixed-column-phone-free-open.png" });
  });
});
