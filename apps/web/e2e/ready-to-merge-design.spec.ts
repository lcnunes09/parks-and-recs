import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * The ready-to-merge pill in the real page (ready-to-merge-pill), against the approved drawing (idea B, section 24):
 * 0, 1, 3 and 8 ready, in light and dark, on a desktop and a phone, with the list open for 3 and 8. The real office
 * serves everything; only the GitHub reading is stood in for (the office reads GitHub with a token this test
 * does not have). It checks the pill is soft green (never the orange of an ask), the tab title, and that the count is
 * never added to Needs you.
 */
const office = new TestOffice();
const SHOTS = "design-shots";
const REPO = "lcnunes09/parks-and-recs";

test.describe.configure({ timeout: 60_000 });

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

const reading = (numbers: readonly number[], status = "connected") => ({
  status,
  checkedAt: Date.now() - 6 * 60_000,
  records: numbers.map((number) => ({
    repo: REPO,
    number,
    branch: `feat/topic-${String(number)}`,
    state: "open",
    health: { merge: "clean", checks: "passing" },
  })),
});

async function open(page: Page) {
  let socket: { send(data: string): void } | undefined;
  let current = reading([]);
  await page.routeWebSocket(/\/live$/, (ws) => {
    const server = ws.connectToServer();
    socket = ws;
    ws.onMessage((message) => {
      server.send(String(message));
    });
    server.onMessage((message) => {
      const parsed = JSON.parse(String(message)) as Record<string, unknown>;
      if (parsed.type === "snapshot") {
        parsed.pullRequests = current;
        ws.send(JSON.stringify(parsed));
      } else if (parsed.type === "pull_requests") {
        // The real office has no token here; its reading is replaced by the one under test.
      } else ws.send(String(message));
    });
  });
  await page.goto(`${office.address}#key=${office.key}`);
  await page.waitForLoadState("networkidle");
  const show = (numbers: readonly number[]) => {
    current = reading(numbers);
    socket?.send(JSON.stringify({ type: "pull_requests", pullRequests: current }));
  };
  return { show };
}

for (const [device, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${device} ${scheme}`, () => {
      test.use({ viewport, colorScheme: scheme });
      const shot = (page: Page, name: string) =>
        page.screenshot({ path: `${SHOTS}/${device}-${scheme}-ready-${name}.png` });

      test("0, 1, 3 and 8 ready: hidden, then one soft green pill with its own count and list", async ({
        page,
      }) => {
        const { show } = await open(page);
        const pill = page.locator(".ready-pill");
        await expect(pill).toHaveCount(0);
        await shot(page, "0");

        for (const numbers of [[7], [7, 9, 11], [1, 2, 3, 4, 5, 6, 7, 8]]) {
          show(numbers);
          await expect(pill).toBeVisible();
          const words =
            device === "phone"
              ? `${String(numbers.length)} ready`
              : `${String(numbers.length)} ready to merge`;
          await expect(pill).toHaveText(words);
          // Soft green, never the orange of an ask.
          const colour = await pill.evaluate((el) => getComputedStyle(el).backgroundColor);
          const [r = 0, g = 0, b = 0] = (colour.match(/[\d.]+/g) ?? []).map(Number);
          expect(g).toBeGreaterThan(r);
          expect(g).toBeGreaterThanOrEqual(b - 10);
          await expect(page).toHaveTitle(`✓ ${String(numbers.length)} · Parks & Recs office`);
          await page.waitForTimeout(1500); // the arrival pulse has ended
          await shot(page, `${String(numbers.length)}-closed`);
          await pill.click();
          const list = page.locator(".ready-list");
          await expect(list).toBeVisible();
          await expect(list.locator("li")).toHaveCount(Math.min(numbers.length, 4));
          await expect(list).toContainText("refreshed every couple of minutes");
          await shot(page, `${String(numbers.length)}-list`);
          if (numbers.length > 4) {
            await list.getByRole("button", { name: "+4 more" }).click();
            await expect(list.locator("li")).toHaveCount(8);
          }
          await page.keyboard.press("Escape");
          await expect(list).toHaveCount(0);
          await expect(pill).toBeFocused();
        }

        show([]);
        await expect(pill).toHaveCount(0);
      });

      test("is on every page and never adds to Needs you", async ({ page }) => {
        const { show } = await open(page);
        show([7, 9, 11]);
        for (const name of ["Office", "Projects", "Board", "Archive", "Tokens", /Control tower|Tower/]) {
          await page.getByRole("tab", { name }).click();
          await expect(page.locator(".ready-pill")).toBeVisible();
        }
        await expect(page.getByRole("button", { name: /^Needs you/ })).toHaveCount(0);
        await expect(page).not.toHaveTitle(/^\(\d+\)/);
      });
    });
  }
}
