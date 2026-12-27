import { createServer, type Server } from "node:http";
import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * A free agent doing something of its own (local-free-time-choices, section 33): the plain standing pose on the open
 * floor with its words in a bubble. A tiny stand-in for the local model service answers every free-time question with
 * an activity the office has no place for, so no model is needed. It waits in real time for a break, so it lives in
 * its own file and its own CI group slot. How it looks is a human call against the drawing; the screenshot is for that.
 */
const SHOTS = "design-shots";
const WISH = "Counting the ceiling tiles";

let service: Server;
let office: TestOffice;

test.beforeAll(async () => {
  test.setTimeout(90_000);
  service = createServer((request, response) => {
    response.writeHead(200, { "content-type": "application/json" });
    if (request.url === "/v1/models") {
      response.end(JSON.stringify({ data: [{ id: "qwen3:14b" }] }));
      return;
    }
    response.end(
      JSON.stringify({
        choices: [{ finish_reason: "stop", message: { content: JSON.stringify({ wish: WISH }) } }],
        usage: { prompt_tokens: 10, completion_tokens: 5 },
      }),
    );
  });
  await new Promise<void>((resolve) => service.listen(0, "127.0.0.1", resolve));
  const { port } = service.address() as { port: number };
  office = new TestOffice({ settings: [`LOCAL_LLM_URL=http://127.0.0.1:${String(port)}`] });
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
  await new Promise((resolve) => service.close(resolve));
});

async function switchOn(page: Page) {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status").first()).toBeVisible();
  await page.getByRole("tab", { name: /^(Control tower|Tower)/ }).click();
  const card = page.getByRole("region", { name: "Local fun" });
  await card.getByRole("switch", { name: "Local fun", exact: true }).click();
  await card.getByRole("button", { name: "Turn on" }).click();
  await expect(card.locator(`[data-label="Local fun state: Ready"]`)).toBeVisible();
  const free = card.getByRole("switch", { name: "Let agents do what they like in free time" });
  await free.click();
  await expect(free).toHaveAttribute("aria-checked", "true");
  return card;
}

// One look is enough to check the pose and the bubble; the bubble itself is the same as the chat bubble in both.
for (const scheme of ["light"] as const) {
  test(`a free agent does something of its own, with its words in a bubble, ${scheme}`, async ({ page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: scheme });
    const card = await switchOn(page);

    // A break comes within a minute or two; the question goes out a little before it. Watch from the room.
    await page.getByRole("tab", { name: "Office", exact: true }).click();
    const bubble = page.locator(".tag .bubble", { hasText: WISH });
    await expect(bubble.first()).toBeVisible({ timeout: 200_000 });
    await page.screenshot({ path: `${SHOTS}/free-time-doing-desktop-${scheme}.png` });

    // Back to off, so the next run starts the way a real office does.
    await page.getByRole("tab", { name: /^(Control tower|Tower)/ }).click();
    await card.getByRole("switch", { name: "Local fun", exact: true }).click();
    await expect(card.getByText("Agents are back to their usual routine.")).toBeVisible();
  });
}
