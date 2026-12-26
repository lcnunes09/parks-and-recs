import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * The four Release History lines (clean-up-stale-release-cards, section 34), in the real page, in light and dark,
 * on a desktop and a phone. Only the release part is stood in for; nothing here can publish anything.
 * The pictures go to design-shots/.
 */
const office = new TestOffice();
const SHOTS = "design-shots";
const MINE = "lcnunes09/parks-and-recs";
const NEXT = "lcnunes09/next-game";

test.describe.configure({ timeout: 90_000 });

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

const DAY = 86_400_000;
const tag = (v: string) => `https://github.com/${MINE}/releases/tag/${v}`;
const line = (result: string, version: string, daysAgo: number, extra: Record<string, unknown> = {}) => ({
  at: Date.now() - daysAgo * DAY,
  action: "publish",
  repo: MINE,
  version,
  result,
  ...extra,
});
const HISTORY = [
  line("published", "v0.23.2", 1, { approval: "card", link: tag("v0.23.2") }),
  line("replaced", "v0.23.1", 1, { byVersion: "v0.23.2" }),
  line("superseded", "v0.23.0", 2, { byVersion: "v0.23.2" }),
  line("expired", "v0.24.0", 4, { reason: "Checks did not pass." }),
];
const releases = {
  open: [],
  held: [],
  done: [],
  history: HISTORY,
  projects: [MINE, NEXT],
  asked: [],
  askedDropped: 0,
  refusedToday: 0,
  computerName: "Home PC",
  latest: {},
};

async function openOffice(page: Page): Promise<void> {
  await page.routeWebSocket(/\/live$/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      server.send(String(message));
    });
    server.onMessage((message) => {
      const parsed = JSON.parse(String(message)) as Record<string, unknown>;
      if (parsed.type === "snapshot") {
        parsed.releases = releases;
        ws.send(JSON.stringify(parsed));
      } else ws.send(String(message));
    });
  });
  await page.goto(`${office.address}#key=${office.key}`);
}

for (const [device, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${device} ${scheme}`, () => {
      test.use({ viewport, colorScheme: scheme });

      test("the four History lines", async ({ page }) => {
        await openOffice(page);
        await page.getByRole("tab", { name: /^(Control tower|Tower)$/ }).click({ timeout: 45_000 });
        await page.getByRole("button", { name: "Open the release board" }).click();
        const history = page
          .getByRole("dialog", { name: "Release board" })
          .getByRole("region", { name: "History" });
        // Three lines show, the fourth hides behind Show older, as for every other History line.
        await page.getByRole("button", { name: "Show older (1)" }).click();
        for (const word of ["Published", "Replaced", "Superseded", "Expired"])
          await expect(history.getByText(word, { exact: true })).toBeVisible();
        await expect(history).toContainText("v0.23.1 replaced by v0.23.2");
        await expect(history).toContainText("Stopped with no action for 3 days. Checks did not pass.");
        await expect(history.getByRole("link", { name: /Open/ })).toHaveCount(2);
        await page.waitForTimeout(300);
        await page.screenshot({ path: `${SHOTS}/release-history-lines-${device}-${scheme}.png` });
      });
    });
  }
}
