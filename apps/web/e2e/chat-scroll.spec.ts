import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

/** Its own office, so the chat holds exactly the lines this test makes. */
const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

test("A long chat: the Chat header stays at the top of its section, so you can fold it from anywhere", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const ids = [
    "generalist",
    "spec-writer",
    "ux-designer",
    "builder",
    "reviewer",
    "qa-tester",
    "release-keeper",
  ];
  for (const id of ids) {
    // Chat keeps a step starting and wrapping up (slim-chat-lines), so each agent works one thread to its end.
    const thread = { sessionId: `scroll-${id}`, sessionName: `Builder: Long chat ${id}` };
    await office.post("prompt_received", id, thread);
    await office.post("session_finished", id, thread);
  }
  const chat = page.getByRole("region", { name: "Office chat" });
  // At least one line each for the start and the wrap-up; office life may add a move or two of its own.
  await expect.poll(() => chat.getByRole("listitem").count()).toBeGreaterThanOrEqual(ids.length * 2);
  expect(await chat.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);

  // Read to the newest line at the bottom, as you would.
  await chat.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  // The heading has nothing to fold on a computer (as drawn); it is still pinned at the top of the section.
  const fold = chat.getByRole("heading", { name: "Chat" });
  const header = await fold.boundingBox();
  const section = await chat.boundingBox();
  // The header is still at the top of the section, and nothing covers it.
  expect(header !== null && section !== null && header.y >= section.y && header.y < section.y + 40).toBe(
    true,
  );
  const onTop = await fold.evaluate((el) => {
    const box = el.getBoundingClientRect();
    return el.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
  });
  expect(onTop).toBe(true);
  await page.screenshot({ path: "design-shots/desktop-chat-scrolled.png" });
});
