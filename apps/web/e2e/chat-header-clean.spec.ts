import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/** Chat lines scroll under the header; none of them may show through above or around it. Its own office. */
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

for (const [name, width, height] of [
  ["desktop", 1440, 800],
  ["short window", 1024, 600],
] as const) {
  test(`No chat text shows above the Chat header (${name})`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    for (let round = 0; round < 3; round += 1) {
      for (const [index, id] of IDS.entries()) {
        const thread = {
          sessionId: `clean-${name.replace(" ", "-")}-${round}-${index}`,
          sessionName: `Builder: A fairly long title that wraps onto a second line ${round}-${index}`,
        };
        await office.post("prompt_received", id, thread);
        await office.post("session_finished", id, thread);
      }
    }
    const chat = page.getByRole("region", { name: "Office chat" });
    await expect.poll(() => chat.getByRole("listitem").count()).toBeGreaterThan(12);
    // Scroll to a few places, including between two lines, where text is most likely to peek out.
    for (const offset of [0, 17, 41, 73, 1000]) {
      await chat.evaluate((el, top) => {
        el.scrollTop = top;
      }, offset);
      // Probe every point just above the header, between the card's top edge and the header row: nothing from the
      // chat lines may be painted there.
      const leaks = await chat.evaluate((section) => {
        const head = section.querySelector(".chat-head");
        if (head === null) return ["no header"];
        const edge = section.getBoundingClientRect();
        const headTop = head.getBoundingClientRect().top;
        const log = section.querySelector("ol");
        if (log === null) return ["no chat log"];
        const found: string[] = [];
        for (let y = Math.ceil(edge.top) + 1; y < headTop; y += 1) {
          for (let x = edge.left + 12; x < edge.right - 12; x += 6) {
            const painted = document.elementFromPoint(x, y);
            if (painted !== null && log.contains(painted)) {
              found.push(`${painted.tagName} @${String(y)}`);
            }
          }
        }
        return found.slice(0, 3);
      });
      expect(leaks, `scrolled to ${String(offset)}`).toEqual([]);
    }
    await page.screenshot({ path: `design-shots/${name.replace(" ", "-")}-chat-header-clean.png` });
  });
}
