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

/** Every thread this file starts is new, so no line repeats an earlier one (the office skips repeats). */
let steps = 0;

/** Two chat lines per agent, so the chat is longer than its share of the column. */
async function busyChat(page: Page, rounds = 2): Promise<Locator> {
  for (let round = 0; round < rounds; round += 1) {
    for (const id of IDS) {
      // A step starting and wrapping up are the two lines Chat keeps (slim-chat-lines).
      steps += 1;
      const thread = { sessionId: `busy-${steps}`, sessionName: `Builder: Busy chat ${steps}` };
      await office.post("prompt_received", id, thread);
      await office.post("session_finished", id, thread);
    }
  }
  const chat = page.getByRole("region", { name: "Office chat" });
  // The office skips repeats, so wait for "plenty of lines" rather than an exact count.
  await expect.poll(() => chat.getByRole("listitem").count()).toBeGreaterThan(IDS.length * rounds);
  return chat;
}

/** A step starting is one of the three lines Chat keeps (slim-chat-lines); each call is a new thread. */
async function startStep(agentId: string, sessionName: string): Promise<void> {
  steps += 1;
  const thread = { sessionId: `step-${steps}`, sessionName };
  // Free first, so the agent starts a step rather than carrying on with one an earlier test left open.
  await office.post("session_finished", agentId, thread);
  await office.post("prompt_received", agentId, thread);
}

/** The chat messages under the Chat header row: how many sit whole in the section, and how many are cut off. */
function messagesInStrip(page: Page): Promise<{ whole: number; cut: number; peeking: boolean }> {
  return page.getByRole("region", { name: "Office chat" }).evaluate((section) => {
    const head = section.querySelector(".chat-head")?.getBoundingClientRect();
    const box = section.getBoundingClientRect();
    const top = head?.bottom ?? box.top;
    let whole = 0;
    let cut = 0;
    for (const li of section.querySelectorAll("li.msg")) {
      const r = li.getBoundingClientRect();
      if (r.bottom <= top + 1 || r.top >= box.bottom - 1) continue;
      if (r.top >= top - 1 && r.bottom <= box.bottom + 1) whole += 1;
      else cut += 1;
    }
    // Nothing of a message shows in the card's top edge, above the header row.
    const above = document.elementFromPoint(box.left + box.width / 2, box.top + 2);
    return { whole, cut, peeking: above?.closest("li.msg") != null };
  });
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

  // Chat never shrinks below its header, its filters and the newest two messages, however long the team and the chat
  // are: exactly two messages sit whole under the header and none is cut off.
  const chat = await page.getByRole("region", { name: "Office chat" }).boundingBox();
  expect(chat && chat.height >= 119).toBeTruthy();
  expect(await messagesInStrip(page)).toEqual({ whole: 2, cut: 0, peeking: false });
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
  await startStep("ux-designer", "UX designer: Follow the newest line");
  // The chat keeps a window of lines, so its length may not grow: wait for the new line itself.
  await expect(chat.getByRole("listitem").last()).toContainText("Follow the newest line");
  await expect.poll(() => inView(chat.getByRole("listitem").last())).toBe(true);

  // Reading back: the chat stays put and counts what arrived.
  await chat.evaluate((el) => {
    el.scrollTop = 0;
  });
  await startStep("spec-writer", "Spec writer: Read back the chat");
  await startStep("release-keeper", "Release keeper: Count new lines");
  const jump = chat.getByRole("button", { name: /new/ });
  // Long timeout: with CI's software 3D the page can stall for seconds before it shows the count.
  await expect(jump).toHaveText(/↓ [123] new/, { timeout: 45_000 });
  expect(await chat.evaluate((el) => el.scrollTop)).toBe(0);
  await page.screenshot({ path: "design-shots/desktop-chat-new-lines.png" });

  await jump.click();
  await expect.poll(() => inView(chat.getByRole("listitem").last())).toBe(true);
  await expect(jump).toBeHidden();
});

// Last in the file: six waiting teammates stay held, and the tests above share this office.
test("Many threads wait on you: Chat keeps its header, filters and exactly the newest two messages", async ({
  page,
}) => {
  await open(page);
  await busyChat(page);
  for (const id of ["generalist", "spec-writer", "ux-designer", "reviewer", "qa-tester", "release-keeper"]) {
    await office.post("approval_requested", id, { tool: "Bash" });
  }
  const chat = page.getByRole("region", { name: "Office chat" });
  await chat.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await expect.poll(() => messagesInStrip(page)).toEqual({ whole: 2, cut: 0, peeking: false });
  await page.screenshot({ path: "design-shots/desktop-chat-strip.png" });
});

test("Many threads wait on you: the Free list can still be scrolled whole into view", async ({ page }) => {
  await open(page);
  const body = page.locator(".threads-panel .threads-body");
  await body.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  const free = page.getByRole("region", { name: "Free" }).getByRole("listitem");
  const last = free.last();
  await expect(last).toBeVisible();
  const [row, box, chat] = await Promise.all([
    last.boundingBox(),
    body.boundingBox(),
    page.getByRole("region", { name: "Office chat" }).boundingBox(),
  ]);
  // The last teammate sits whole inside the panel's own area, above Chat: not cut off at either edge.
  expect(row && box && row.y >= box.y && row.y + row.height <= box.y + box.height + 1).toBe(true);
  expect(row && chat && row.y + row.height <= chat.y + 1).toBe(true);
  await page.screenshot({ path: "design-shots/desktop-free-list-crowded.png" });
});
