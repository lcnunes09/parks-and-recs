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
    if (request.url === "/v1/models") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify({ data: [{ id: "qwen3:14b" }] }));
      return;
    }
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk: string) => {
      body += chunk;
    });
    request.on("end", () => {
      let schemaName = "wish";
      try {
        const parsed = JSON.parse(body) as { response_format?: { json_schema?: { name?: string } } };
        if (typeof parsed.response_format?.json_schema?.name === "string") {
          schemaName = parsed.response_format.json_schema.name;
        }
      } catch {
        // Leave schemaName as "wish".
      }
      // Answer banter/invite ("lines") requests with a valid line too: returning a wish shape
      // makes LocalFun treat the service as "unusable" for 5 minutes, starving the wish request.
      const content =
        schemaName === "lines"
          ? { lines: [{ speaker: "generalist", text: "Fancy a quick break?" }] }
          : { wish: WISH };
      response.writeHead(200, { "content-type": "application/json" });
      response.end(
        JSON.stringify({
          choices: [{ finish_reason: "stop", message: { content: JSON.stringify(content) } }],
          usage: { prompt_tokens: 10, completion_tokens: 5 },
        }),
      );
    });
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

// One break is waited for (about 96 s); every look is then taken from the same moment, so the CI group budget does
// not grow: light and dark, desktop and phone. The bubble must have its tail, pointing down at the name tag.
const LOOKS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
] as const;

test("a free agent does something of its own, with its words in a bubble and a tail", async ({ page }) => {
  test.setTimeout(240_000);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "light" });
  const card = await switchOn(page);

  // A break comes within a minute or two; the question goes out a little before it. Watch from the room.
  await page.getByRole("tab", { name: "Office", exact: true }).click();
  const tag = page.locator(".tag", { has: page.locator(".bubble", { hasText: WISH }) }).first();
  await expect(tag.locator(".bubble")).toBeVisible({ timeout: 200_000 });

  for (const look of LOOKS) {
    for (const scheme of ["light", "dark"] as const) {
      await page.setViewportSize({ width: look.width, height: look.height });
      await page.emulateMedia({ colorScheme: scheme });
      await expect(tag.locator(".bubble")).toBeVisible();
      const tail = tag.locator(".bubble-tail");
      await expect(tail).toBeVisible();
      // All three boxes are read in one go: the agent may be walking, so separate reads could differ.
      const box = await tag.evaluate((el) => {
        const rect = (selector: string) => (el.querySelector(selector) as Element).getBoundingClientRect();
        const bubble = rect(".bubble");
        const tail = rect(".bubble-tail");
        const name = rect("button");
        return {
          fromBubble: tail.top - bubble.bottom,
          toName: name.top - tail.bottom,
          inside: tail.left >= bubble.left && tail.right <= bubble.right,
        };
      });
      // The tail hangs under the bubble (a rotated square, so its box reaches a few pixels past the point), above
      // the name tag, and within the bubble's width.
      expect(box.fromBubble, `${look.name} ${scheme}: tail starts under the bubble`).toBeGreaterThanOrEqual(
        -20,
      );
      expect(box.toName, `${look.name} ${scheme}: tail ends above the name`).toBeGreaterThanOrEqual(-12);
      expect(box.inside, `${look.name} ${scheme}: tail is within the bubble width`).toBe(true);
      // The shot is cut around the agent so the bubble and its tail show on a phone too, where the panel covers the room.
      // On a phone the panels cover the whole room, so they are hidden for the shot only.
      await page.evaluate((hide) => {
        for (const el of document.querySelectorAll<HTMLElement>(".floating .side, .floating .tabs-bar"))
          el.style.setProperty("visibility", hide ? "hidden" : "visible");
      }, look.name === "phone");
      const at = await tag.boundingBox();
      // The cut is kept inside the window: the agent may be walking near an edge, and a cut that reaches outside the
      // picture is refused by the browser.
      const width = Math.min(look.width, 400);
      const height = Math.min(look.height, 260);
      await page.screenshot({
        path: `${SHOTS}/free-time-doing-${look.name}-${scheme}.png`,
        clip: {
          x: Math.min(Math.max(0, (at?.x ?? 0) - 120), look.width - width),
          y: Math.min(Math.max(0, (at?.y ?? 0) - 60), look.height - height),
          width,
          height,
        },
      });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => {
    for (const el of document.querySelectorAll<HTMLElement>(".floating .side, .floating .tabs-bar"))
      el.style.removeProperty("visibility");
  });

  // Back to off, so the next run starts the way a real office does.
  await page.getByRole("tab", { name: /^(Control tower|Tower)/ }).click();
  await card.getByRole("switch", { name: "Local fun", exact: true }).click();
  await expect(card.getByText("Agents are back to their usual routine.")).toBeVisible();
});
