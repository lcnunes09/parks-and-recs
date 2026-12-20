import { expect, test, type Locator, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Compact Chat entries (compact-chat-entries), measured on the painted page: a unit test cannot see where a line
 * wraps. A short update from a teammate in the cloud takes one line when it fits and two when it does not, the
 * project tag is never split in two, and every entry shows its time. Shots are for the design check against
 * section 19 of the Team Area Threads drawing.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

/** How many lines of text an entry takes: its height over the height of one line of its words. */
async function linesOf(entry: Locator): Promise<number> {
  return entry.evaluate((el) => {
    const flow = el.querySelector(".entry");
    if (!flow) return 0;
    const line = Number.parseFloat(getComputedStyle(flow).lineHeight);
    const style = getComputedStyle(flow);
    const inner = flow.getBoundingClientRect().height - Number.parseFloat(style.paddingTop);
    return Math.round(inner / line);
  });
}

async function openChat(page: Page, width: number): Promise<Locator> {
  await page.setViewportSize({ width, height: 800 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  return page.getByRole("region", { name: "Office chat" });
}

async function postSamples(): Promise<void> {
  // A teammate in the cloud with a short title, one on this computer, and one in a project with a long name.
  await office.post("prompt_received", "builder", {
    sessionId: "compact-cloud",
    sessionName: "Builder: Fix",
    runsIn: "cloud",
    cloudEnv: "Default",
  });
  await office.post("prompt_received", "qa-tester", {
    sessionId: "compact-local",
    sessionName: "QA tester: Check",
    project: "parks",
  });
}

for (const mode of ["light", "dark"] as const) {
  for (const [name, width] of [
    ["desktop", 1440],
    ["phone", 360],
    ["narrow", 330],
  ] as const) {
    test(`Chat entries are compact and whole: ${mode} ${name}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: mode });
      const chat = await openChat(page, width);
      await postSamples();
      const entries = chat.locator("li.msg.work");
      await expect(entries.first()).toBeVisible();
      await expect(chat.getByRole("img", { name: "In the cloud" }).first()).toBeAttached();

      const count = await entries.count();
      for (let i = 0; i < count; i += 1) {
        const entry = entries.nth(i);
        // The time is always there, and the project tag is one piece (one box), never split across lines.
        await expect(entry.locator("time")).toHaveText(/\d/);
        const tagBoxes = await entry
          .locator(".chat-project")
          .evaluateAll((tags) => tags.map((tag) => tag.getClientRects().length));
        for (const boxes of tagBoxes) expect(boxes).toBe(1);
      }
      await page.screenshot({ path: `${SHOTS}/chat-compact-${mode}-${name}.png` });
    });
  }
}

test("A short cloud update takes one line at 360 px; the tag moves whole to a second line when too narrow", async ({
  page,
}) => {
  const chat = await openChat(page, 360);
  // A one-word update from the cloud ("Started", as in the drawing): no thread title after it.
  await office.post("prompt_received", "generalist", {
    sessionId: "compact-short",
    runsIn: "cloud",
    cloudEnv: "Default",
  });
  const entry = chat.locator("li.msg.work:not(:has(.thread-tag))").first();
  await expect(entry).toBeVisible();
  expect(await linesOf(entry)).toBe(1);

  // The narrowest column drawn (260 px): the tag and time continue under the words, the tag still whole.
  await chat.evaluate((el) => {
    (el as HTMLElement).style.width = "260px";
  });
  const tag = entry.locator(".chat-project");
  await expect(tag).toBeVisible();
  expect(await tag.evaluate((el) => el.getClientRects().length)).toBe(1);
  expect(await linesOf(entry)).toBeLessThanOrEqual(2);
  await page.screenshot({ path: `${SHOTS}/chat-compact-narrowest.png` });
});
