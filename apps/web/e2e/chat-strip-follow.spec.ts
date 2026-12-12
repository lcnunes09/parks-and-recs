import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * While you are not reading back, Chat must keep showing the newest two lines when a thread starts waiting on you,
 * even though the Threads panel grows at the same moment and squeezes Chat. A fresh office for each test.
 */
const office = new TestOffice();
const IDS = ["generalist", "spec-writer", "ux-designer", "reviewer", "qa-tester", "release-keeper"];

test.beforeEach(async () => {
  await office.start();
});

test.afterEach(async () => {
  await office.remove();
});

test.use({ viewport: { width: 1440, height: 800 } });

async function open(page: Page): Promise<void> {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
}

/** The newest chat lines that sit whole under the header, and whether Chat shows a "new lines" pill. */
function strip(page: Page): Promise<{ lastWhole: boolean; hiddenBelow: number; pill: boolean }> {
  return page.getByRole("region", { name: "Office chat" }).evaluate((section) => {
    const head = section.querySelector(".chat-head")?.getBoundingClientRect();
    const box = section.getBoundingClientRect();
    const items = [...section.querySelectorAll("li.msg")].map((li) => li.getBoundingClientRect());
    const top = head?.bottom ?? box.top;
    // Lines the strip should show but has scrolled out of reach below its bottom edge.
    const hiddenBelow = items.filter((r) => r.bottom > box.bottom + 1).length;
    const last = items.at(-1);
    return {
      lastWhole: last !== undefined && last.top >= top - 1 && last.bottom <= box.bottom + 1,
      hiddenBelow,
      pill: [...section.querySelectorAll("button")].some((b) => /new/.test(b.textContent)),
    };
  });
}

for (const [name, width, height] of [
  ["desktop", 1440, 800],
  ["short window", 1024, 600],
] as const) {
  test(`Threads start waiting one after another, Chat keeps showing its newest lines (${name})`, async ({
    page,
  }) => {
    const tag = name.replace(" ", "-");
    await page.setViewportSize({ width, height });
    await open(page);
    const chat = page.getByRole("region", { name: "Office chat" });
    // A chat with history first, so it scrolls.
    for (const [index, id] of IDS.entries()) {
      const old = { sessionId: `old-${tag}-${index}`, sessionName: `Builder: Earlier ${name} ${index}` };
      await office.post("prompt_received", id, old);
      await office.post("session_finished", id, old);
    }
    await expect(chat).toContainText(`Earlier ${name} 5`, { timeout: 20_000 });
    for (const [index, id] of IDS.entries()) {
      const thread = {
        sessionId: `follow-${tag}-${index}`,
        sessionName: `Builder: Follow ${name} ${index}`,
      };
      // Free first: an agent still held by the desktop run starts this one cleanly.
      await office.post("session_finished", id, thread);
      await office.post("prompt_received", id, thread);
      await office.post("approval_requested", id, { ...thread, tool: "Bash" });
      // Its "Needs you" line is the newest one: it is whole in the strip, nothing hangs below, and no pill says
      // new lines wait out of view.
      await expect(chat).toContainText(`Follow ${name} ${index}`, { timeout: 20_000 });
      await expect.poll(() => strip(page)).toEqual({ lastWhole: true, hiddenBelow: 0, pill: false });
    }
    await page.screenshot({ path: `design-shots/${name.replace(" ", "-")}-chat-strip-follows.png` });
  });
}
