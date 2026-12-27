import { createServer, type Server } from "node:http";
import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Design check for the Local fun card (local-fun-writer, section 33 of the approved drawing). It takes the same
 * screenshots on every run, light and dark, desktop and phone, so a reviewer can put them next to the drawing: off,
 * the first-time panel, ready, not available, and free time on. A tiny stand-in for the local model service answers
 * on this computer, so no model is needed. It checks that the pieces are there and calm (amber, never red); how it
 * looks is a human call against the drawing.
 */
const SHOTS = "design-shots";
test.describe.configure({ timeout: 120_000 });

let service: Server;
let answering = true;
let office: TestOffice;

test.beforeAll(async () => {
  test.setTimeout(90_000);
  service = createServer((request, response) => {
    if (!answering || request.url !== "/v1/models") {
      response.writeHead(503).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ data: [{ id: "qwen3:14b" }] }));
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

const VIEWS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 1500 },
] as const;
const SCHEMES = ["light", "dark"] as const;

async function openCard(page: Page) {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status").first()).toBeVisible();
  await page.getByRole("tab", { name: /^(Control tower|Tower)/ }).click();
  const card = page.getByRole("region", { name: "Local fun" });
  await expect(card).toBeVisible();
  return card;
}

for (const view of VIEWS) {
  for (const scheme of SCHEMES) {
    test(`local fun card, ${view.name} ${scheme}`, async ({ page }) => {
      answering = true;
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      const card = await openCard(page);
      const shot = async (state: string) => {
        // The tab bar floats over the page; take it out of the picture so it does not hide the card's edge.
        await page.locator(".tabs-bar").evaluate((el) => {
          el.style.setProperty("visibility", "hidden");
        });
        await card.scrollIntoViewIfNeeded();
        await card.screenshot({ path: `${SHOTS}/local-fun-${view.name}-${scheme}-${state}.png` });
      };
      const main = card.getByRole("switch", { name: "Local fun", exact: true });
      const free = card.getByRole("switch", { name: "Let agents do what they like in free time" });

      // Off, the way every office starts: nothing local happens, the rows below are greyed.
      if ((await main.getAttribute("aria-checked")) === "true") await main.click();
      await expect(card.locator(`[data-label="Local fun state: Off"]`)).toBeVisible();
      await expect(card.getByRole("note", { name: "Closed off, always" })).toBeVisible();
      await expect(free).toBeDisabled();
      await shot("off");

      // The first-time panel: nothing is on until Turn on.
      await main.click();
      await expect(card.getByRole("group", { name: "Before you turn this on" })).toBeVisible();
      await expect(main).toHaveAttribute("aria-checked", "false");
      await shot("first-time");

      // Ready: the stand-in service answers and lists the model.
      await card.getByRole("button", { name: "Turn on" }).click();
      await expect(card.locator(`[data-label="Local fun state: Ready"]`)).toBeVisible();
      await expect(card.getByRole("group", { name: "Local fun facts" })).toContainText("qwen3:14b");
      await shot("ready");

      // Free time on, in Replace mode.
      // The card changes only once the office confirms the choice, so click, then wait for it to show as selected.
      const replace = card.getByRole("radio", { name: /Replace the paid model/ });
      await replace.click();
      await expect(replace).toBeChecked();
      await free.click();
      await expect(free).toHaveAttribute("aria-checked", "true");
      await shot("free-time");

      // Not available: amber, one reason, one step, and no Needs you entry.
      answering = false;
      await card.getByRole("button", { name: "Check" }).click();
      const chip = card.locator(`[data-label="Local fun state: Not available"]`);
      await expect(chip).toBeVisible();
      await expect(card.getByRole("group", { name: "Why Local fun is not available" })).toContainText(
        "The service is not running.",
      );
      await expect(chip).toHaveAttribute("data-state", "unavailable"); // amber by its own style, never red
      await shot("not-available");

      // Back to off, so the next run starts the way a real office does.
      await main.click();
      await expect(card.getByText("Agents are back to their usual routine.")).toBeVisible();
    });
  }
}

/**
 * The "local" mark on a chat line (section 33): blue, always with the word, readable in both looks. The office writes
 * local lines only in a meeting, so one is put into the log; the stylesheet is what is measured.
 */
function channels(colour: string): number[] {
  return (/\(([^)]+)\)/.exec(colour)?.[1] ?? "").split(/[ ,/]+/).map(Number);
}
function lightness(colour: string): number {
  const [r = 0, g = 0, b = 0] = channels(colour).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

for (const view of VIEWS) {
  for (const scheme of SCHEMES) {
    test(`local mark in chat, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await page.goto(`${office.address}#key=${office.key}`);
      await expect(page.getByRole("status").first()).toBeVisible();
      const chat = page.getByRole("region", { name: "Office chat" });
      // A fresh office may have said nothing yet, so the chat shows "Nothing said yet." and no list: make the list.
      const colours = await chat.evaluate((region) => {
        let log = region.querySelector("ol.log");
        if (log === null) {
          log = document.createElement("ol");
          log.className = "log";
          const note = region.querySelector("p.note");
          if (note === null) region.append(log);
          else note.replaceWith(log);
        }
        for (const [mark, words] of [
          ["local-mark", "local"],
          ["fun-mark", "fun tokens"],
        ] as const) {
          const li = document.createElement("li");
          li.className = "msg social";
          const entry = document.createElement("div");
          entry.className = "entry";
          const name = document.createElement("b");
          name.textContent = "Priya";
          const tag = document.createElement("span");
          tag.className = mark;
          tag.textContent = words;
          const bubble = document.createElement("span");
          bubble.className = "bubble";
          bubble.textContent = "Tea, then back to it?";
          entry.append(name, tag, document.createTextNode(" "), bubble);
          const avatar = document.createElement("span");
          avatar.className = "avatar";
          avatar.setAttribute("aria-hidden", "true");
          li.append(avatar, entry);
          log.append(li);
        }
        const style = getComputedStyle(log.querySelector(".local-mark") as Element);
        return { fill: style.backgroundColor, text: style.color };
      });
      await expect(chat.locator(".local-mark")).toHaveText("local");
      const [hi = 0, lo = 0] = [lightness(colours.fill), lightness(colours.text)].sort((a, b) => b - a);
      expect((hi + 0.05) / (lo + 0.05)).toBeGreaterThan(4.5);
      await chat.scrollIntoViewIfNeeded();
      await chat.screenshot({ path: `${SHOTS}/local-mark-${view.name}-${scheme}.png` });
    });
  }
}
