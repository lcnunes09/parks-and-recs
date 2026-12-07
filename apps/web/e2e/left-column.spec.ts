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
  await expect(page.getByRole("complementary", { name: "Needs you" })).toBeHidden();
  await expect(page.getByRole("button", { name: /Needs you/ })).toHaveCount(0);

  await office.post("approval_requested", "builder", { tool: "Bash" });
  await page.getByRole("tab", { name: "Board" }).click();
  const back = page.getByRole("button", { name: /Needs you/ });
  await expect(back).toBeVisible();
  await page.screenshot({ path: "design-shots/desktop-board-needs-you-button.png" });

  await back.click();
  await expect(page.getByRole("tab", { name: "Office" })).toHaveAttribute("aria-selected", "true");
  const tray = page.getByRole("complementary", { name: "Needs you" });
  await expect(tray.getByRole("button", { name: /Needs you/ })).toHaveAttribute("aria-expanded", "true");
});

test("Needs you stays in sight: a long team and a busy chat never squeeze it", async ({ page }) => {
  await open(page);
  await office.post("approval_requested", "reviewer", { tool: "Bash" });
  await busyChat(page);

  const tray = page.getByRole("complementary", { name: "Needs you" });
  await expect(tray.getByRole("button", { name: "Show me" }).first()).toBeVisible();
  // The whole ask shows: the tray does not scroll, and its "Show me" is inside the window.
  expect(await tray.evaluate((el) => el.scrollHeight <= el.clientHeight + 1)).toBe(true);
  expect(await inView(tray.getByRole("button", { name: "Show me" }).first())).toBe(true);

  // Team and Chat share the rest, about evenly, each with room for several rows.
  const team = await page.locator(".side > .team-section:not(.chat)").boundingBox();
  const chat = await page.getByRole("region", { name: "Office chat" }).boundingBox();
  expect(team && chat && team.height > 120 && chat.height > 120).toBeTruthy();
  expect(team && chat && Math.abs(team.height - chat.height) < 60).toBeTruthy();
  await page.screenshot({ path: "design-shots/desktop-left-column.png" });
});

test("Chat folded: Team grows into the space", async ({ page }) => {
  await open(page);
  const before = await page.locator(".side > .team-section:not(.chat)").boundingBox();
  await page.getByRole("region", { name: "Office chat" }).getByRole("button", { name: /Chat/ }).click();
  const after = await page.locator(".side > .team-section:not(.chat)").boundingBox();
  expect(before && after && after.height >= before.height).toBeTruthy();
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
  await expect(jump).toHaveText(/↓ [12] new/);
  expect(await chat.evaluate((el) => el.scrollTop)).toBe(0);
  await page.screenshot({ path: "design-shots/desktop-chat-new-lines.png" });

  await jump.click();
  await expect.poll(() => inView(chat.getByRole("listitem").last())).toBe(true);
  await expect(jump).toBeHidden();
});

test("Quiet work: Sam running a command for 12 minutes with no news says so, and looks hollow", async ({
  page,
}) => {
  await open(page);
  const twelveMinutesAgo = new Date(Date.now() - 12 * 60_000).toISOString();
  await office.post("tool_started", "generalist", { tool: "Bash", occurredAt: twelveMinutesAgo });

  const row = page.getByRole("navigation", { name: "Team" }).getByRole("button", { name: /Sam/ });
  await expect(row).toContainText("Running a command");
  await expect(row).toContainText(/no news for 1[12] min/);
  await expect(row.locator(".dot")).toHaveClass(/stale/);
  await page.screenshot({ path: "design-shots/desktop-quiet-work.png" });

  await row.click();
  await expect(page.getByRole("dialog", { name: "Sam" })).toContainText(/Last news\s*1[12] min ago/);
  await page.screenshot({ path: "design-shots/desktop-quiet-work-card.png" });

  // News arrives again: the words go away.
  await office.post("tool_started", "generalist", { tool: "Edit" });
  await expect(row).not.toContainText("no news");
});
