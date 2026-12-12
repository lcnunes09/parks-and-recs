import { expect, test } from "@playwright/test";
import { TestOffice } from "./office.ts";

/** A chat line about a thread that waits on you wears a real orange bar (a unit test can only see its class name). */
const office = new TestOffice();

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

test("The Chat line of a thread that waits on you has an orange bar on its left, and others do not", async ({
  page,
}) => {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
  const calm = { sessionId: "bar-calm", sessionName: "Builder: A calm step" };
  await office.post("prompt_received", "spec-writer", calm);
  await office.post("session_finished", "spec-writer", calm);
  const asking = { sessionId: "bar-ask", sessionName: "Builder: A step that asks" };
  await office.post("prompt_received", "ux-designer", asking);
  await office.post("approval_requested", "ux-designer", { ...asking, tool: "Bash" });

  const chat = page.getByRole("region", { name: "Office chat" });
  const bar = (text: string) =>
    chat
      .getByRole("listitem")
      .filter({ hasText: text })
      .last()
      .evaluate((li) => {
        const style = getComputedStyle(li);
        return { width: style.borderLeftWidth, colour: style.borderLeftColor };
      });
  await expect.poll(() => bar("A step that asks")).toMatchObject({ width: "3px" });
  const waiting = await bar("A step that asks");
  const calmLine = await bar("A calm step");
  // Orange is a strong red and a middle green with little blue; the quiet lines have no such bar.
  const [r = 0, g = 0, b = 0] = (waiting.colour.match(/\d+/g) ?? []).map(Number);
  expect(r).toBeGreaterThan(200);
  expect(g).toBeGreaterThan(60);
  expect(g).toBeLessThan(160);
  expect(b).toBeLessThan(80);
  expect(calmLine.width).not.toBe("3px");
});
