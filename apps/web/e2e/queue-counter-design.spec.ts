import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * The queue counter, wall screen and lamps in the real 3D room (office-siren, section 25 drawing E): 0, 1, 3 and 8
 * asks, light and dark, desktop and phone. The room is a picture, so the checks read what the page says about the
 * same count (the tab title and the Needs you button) and the screenshots are the human check of placement, the
 * number, the screen and the lamps. The office is the real one; asks come in the way the approval hook sends them.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 120_000 });

// A fresh office for each shot set, so one run's waiting threads never count in the next.
test.beforeEach(async () => {
  await office.start();
});

test.afterEach(async () => {
  await office.remove();
});

/**
 * Five asks come from Builder threads (Leo and four extras seated for the extra threads), then three from teammates who
 * hold their own seat, so eight different threads wait.
 */
const ASKERS = [
  ["generalist", "Builder"],
  ["generalist", "Builder"],
  ["generalist", "Builder"],
  ["generalist", "Builder"],
  ["generalist", "Builder"],
  ["reviewer", "Reviewer"],
  ["spec-writer", "Spec writer"],
  ["qa-tester", "QA tester"],
] as const;

let asked = 0;
/** Adds one more waiting thread, each with its own title, until `count` wait. */
async function waitUntil(page: Page, count: number): Promise<void> {
  while (asked < count) {
    asked += 1;
    const sessionId = `siren-${String(asked)}`;
    const [agent, role] = ASKERS.at(asked - 1) ?? ["generalist", "Builder"];
    await office.post("approval_requested", agent, {
      sessionId,
      sessionName: `${role}: Siren check ${String(asked)}`,
      project: "game-site",
      runsIn: "cloud",
      tool: "Bash",
    });
    // The tab count is the same number the counter shows; waiting for it also waits for the room to catch up.
    await expect.poll(() => page.title(), { timeout: 15_000 }).toContain(`(${String(asked)}) `);
  }
}

for (const [device, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${device} ${scheme}`, () => {
      test.use({ viewport, colorScheme: scheme, deviceScaleFactor: 2 });

      test("0, 1, 3 and 8 asks: the tab count follows, and the room is photographed", async ({ page }) => {
        asked = 0;
        await open(page);
        await expect(page).toHaveTitle(/^Parks & Recs office$/);
        await shot(page, device, scheme, 0);
        for (const count of [1, 3, 8]) {
          await waitUntil(page, count);
          await page.waitForTimeout(1200);
          await shot(page, device, scheme, count);
        }
      });
    });
  }
}

async function open(page: Page) {
  await page.goto(`${office.address}#key=${office.key}`);
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(1500);
}

async function shot(page: Page, device: string, scheme: string, count: number | string) {
  await page.screenshot({ path: `${SHOTS}/${device}-${scheme}-asks-${String(count)}.png` });
}

const REPO = "lcnunes09/parks-and-recs";

/** A GitHub reading with these pull requests ready to merge (the office has no token in this test, so it is stood in for). */
const readyReading = (numbers: readonly number[]) => ({
  status: "connected",
  checkedAt: Date.now() - 6 * 60_000,
  records: numbers.map((number) => ({
    repo: REPO,
    number,
    branch: `feat/topic-${String(number)}`,
    state: "open",
    health: { merge: "clean", checks: "passing" },
  })),
});

test.describe("green lamp, desktop light", () => {
  test.use({ viewport: { width: 1440, height: 900 }, colorScheme: "light", deviceScaleFactor: 2 });

  test("shines steadily while a pull request is ready, and never moves the counter", async ({ page }) => {
    await page.routeWebSocket(/\/live$/, (ws) => {
      const server = ws.connectToServer();
      ws.onMessage((message) => {
        server.send(String(message));
      });
      server.onMessage((message) => {
        const parsed = JSON.parse(String(message)) as Record<string, unknown>;
        if (parsed.type === "snapshot") {
          parsed.pullRequests = readyReading([501, 502]);
          ws.send(JSON.stringify(parsed));
        } else if (parsed.type !== "pull_requests") ws.send(String(message));
      });
    });
    await open(page);
    // Two ready pull requests, no asks: the pill and the green lamp show, the tab count and the counter do not.
    await expect(page.locator(".ready-pill")).toBeVisible();
    await expect(page).toHaveTitle(/^✓ 2 · Parks & Recs office$/);
    await shot(page, "desktop", "light", "green-lamp-0");
  });
});
