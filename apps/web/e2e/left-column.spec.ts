import { expect, test, type Locator, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * The left column (tidy-office-panels): Needs you is never squeezed by a long team and a busy chat; Team and Chat
 * share what is left; the chat follows the newest line; on the other pages Needs you is a button on the tabs.
 * Its own office, so the chat and the asks hold exactly what this file makes.
 */
const office = new TestOffice();
const IDS = ["generalist", "spec-writer", "ux-designer", "builder", "qa-tester", "release-keeper"];

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

test.use({ viewport: { width: 1440, height: 800 } });

async function open(page: Page): Promise<void> {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
}

/** Two chat lines per agent, so the chat is longer than its share of the column. */
async function busyChat(page: Page, rounds = 2): Promise<Locator> {
  for (let round = 0; round < rounds; round += 1) {
    for (const id of IDS) {
      await office.post("tool_started", id, { tool: "Read" });
      await office.post("reply_ready", id);
    }
  }
  const chat = page.getByRole("region", { name: "Office chat" });
  // The office skips repeats, so wait for "plenty of lines" rather than an exact count.
  await expect.poll(() => chat.getByRole("listitem").count()).toBeGreaterThan(IDS.length * rounds);
  return chat;
}

/** True when the element's bottom edge is inside its scrolling parent's visible area. */
function inView(item: Locator): Promise<boolean> {
  return item.evaluate((el) => {
    let box: Element | null = el.parentElement;
    while (box && getComputedStyle(box).overflowY !== "auto") box = box.parentElement;
    if (!box) return false;
    const outer = box.getBoundingClientRect();
    const inner = el.getBoundingClientRect();
    return inner.bottom <= outer.bottom + 1 && inner.top >= outer.top - 1;
  });
}

test("On another page Needs you is a button on the tabs, only while something waits", async ({ page }) => {
  await open(page);
  await page.getByRole("tab", { name: "Projects" }).click();
  await expect(page.getByRole("complementary", { name: "Threads" })).toBeHidden();
  await expect(page.getByRole("button", { name: /^Needs you/ })).toHaveCount(0);

  await office.post("approval_requested", "builder", { tool: "Bash" });
  await page.getByRole("tab", { name: "Board" }).click();
  const back = page.getByRole("button", { name: /^Needs you/ });
  await expect(back).toBeVisible();
  await page.screenshot({ path: "design-shots/desktop-board-needs-you-button.png" });

  await back.click();
  await expect(page.getByRole("tab", { name: "Office" })).toHaveAttribute("aria-selected", "true");
  const tray = page.getByRole("complementary", { name: "Threads" });
  await expect(tray.getByRole("button", { name: /^Threads/ })).toHaveAttribute("aria-expanded", "true");
});

test("The Threads panel grows for what waits on you, and Chat keeps its header and two lines", async ({
  page,
}) => {
  await open(page);
  await office.post("approval_requested", "reviewer", { tool: "Bash" });
  await busyChat(page);

  const tray = page.getByRole("complementary", { name: "Threads" });
  const ask = tray.getByText(/Allow this action/).first();
  await expect(ask).toBeVisible();
  expect(await inView(ask)).toBe(true);

  // Chat never shrinks below its header, its filters and two lines, however long the team and the chat are.
  const chat = await page.getByRole("region", { name: "Office chat" }).boundingBox();
  expect(chat && chat.height >= 119).toBeTruthy();
  await page.screenshot({ path: "design-shots/desktop-left-column.png" });
});

test("Chat folded: the Threads panel shows all its rows without scrolling", async ({ page }) => {
  await open(page);
  const panel = page.locator(".side > .threads-panel");
  await page.getByRole("region", { name: "Office chat" }).getByRole("button", { name: /Chat/ }).click();
  // The room Chat gave up goes to the panel: nothing in it is cut off. (Its rows change as the office lives, so
  // the check is on what is cut off, not on one height measured twice.)
  await expect.poll(() => panel.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
});

test("The chat follows the newest line, and waits with '↓ N new' while you read back", async ({ page }) => {
  await open(page);
  const chat = await busyChat(page, 1);
  // At the bottom: a new line scrolls into view by itself.
  await expect.poll(() => inView(chat.getByRole("listitem").last())).toBe(true);
  const lines = await chat.getByRole("listitem").count();
  await office.post("subagent_started", "builder", { helper: "qa-tester" });
  await expect.poll(() => chat.getByRole("listitem").count()).toBeGreaterThan(lines);
  await expect.poll(() => inView(chat.getByRole("listitem").last())).toBe(true);

  // Reading back: the chat stays put and counts what arrived.
  await chat.evaluate((el) => {
    el.scrollTop = 0;
  });
  await office.post("subagent_started", "spec-writer", { helper: "ux-designer" });
  await office.post("subagent_started", "release-keeper", { helper: "generalist" });
  const jump = chat.getByRole("button", { name: /new/ });
  // Long timeout: with CI's software 3D the page can stall for seconds before it shows the count.
  await expect(jump).toHaveText(/↓ [123] new/, { timeout: 45_000 });
  expect(await chat.evaluate((el) => el.scrollTop)).toBe(0);
  await page.screenshot({ path: "design-shots/desktop-chat-new-lines.png" });

  await jump.click();
  await expect.poll(() => inView(chat.getByRole("listitem").last())).toBe(true);
  await expect(jump).toBeHidden();
});
