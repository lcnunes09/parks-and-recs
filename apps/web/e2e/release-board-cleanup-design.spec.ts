import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * The cleaner Release board (release-board-cleanup), in the real page, in light and dark, on a desktop and a phone:
 * a calm board, one held version with a request from an unknown thread, three held across two projects, and the
 * card of a version that is already out. Only the release part is stood in for; nothing here can publish anything.
 * The pictures go to design-shots/ and are copied to docs/design/release-board-cleanup-build/ for the review.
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

const SHA = "4f2a9c1".padEnd(40, "0");
const DAY = 86_400_000;
const entry = (change: Record<string, unknown>) => ({
  id: "r1",
  repo: MINE,
  version: "v0.19.0",
  sha: SHA,
  notes: "## New\n- A thing",
  state: "held",
  checks: [{ id: "main-green", ok: true, reason: "The main line passes its required checks." }],
  releaseWorkflows: [],
  immutableReleases: false,
  suggested: true,
  ...change,
});
const publish = (repo: string, version: string, daysAgo: number) => ({
  at: Date.now() - daysAgo * DAY,
  action: "publish",
  repo,
  version,
  approval: "card",
  result: "published",
  link: `https://github.com/${repo}/releases/tag/${version}`,
});
const latestOf = (repo: string, version: string, daysAgo: number, status: string) => ({
  version,
  at: Date.now() - daysAgo * DAY,
  link: `https://github.com/${repo}/releases/tag/${version}`,
  install: {
    tag: version,
    status,
    publishedAt: Date.now() - daysAgo * DAY,
    watching: false,
    busy: false,
  },
});
const HISTORY = [
  publish(MINE, "v0.18.0", 1),
  publish(MINE, "v0.17.0", 2),
  publish(MINE, "v0.16.1", 9),
  publish(MINE, "v0.16.0", 10),
  publish(MINE, "v0.15.0", 15),
];
const base = {
  open: [],
  held: [],
  done: [],
  history: HISTORY,
  projects: [MINE, NEXT],
  asked: [],
  askedDropped: 0,
  refusedToday: 0,
  computerName: "Home PC",
  latest: { [MINE]: latestOf(MINE, "v0.18.0", 1, "installed") },
};
const stranger = {
  id: "a1",
  repo: MINE,
  version: "v0.19.0",
  thread: "e266f3aaaa11",
  role: "release keeper",
  at: Date.now() - 600_000,
  reason: { code: "never-heard" },
};
const STATES: readonly (readonly [string, Record<string, unknown>])[] = [
  ["calm", base],
  ["one-held-and-request", { ...base, held: [entry({})], asked: [stranger] }],
  [
    "three-held-two-projects",
    {
      ...base,
      held: [
        entry({ id: "h1", version: "v0.20.0" }),
        entry({ id: "h2", version: "v0.19.1" }),
        entry({ id: "h3", repo: NEXT, version: "v0.4.0" }),
      ],
      latest: {
        [MINE]: latestOf(MINE, "v0.18.0", 1, "building"),
        [NEXT]: latestOf(NEXT, "v0.3.1", 2, "installed"),
      },
    },
  ],
];

/** Opens the office with the stood-in releases. Returns a way to send the window a newer view, as the office does. */
async function openOffice(
  page: Page,
  releases: Record<string, unknown>,
): Promise<(next: Record<string, unknown>) => void> {
  let push: (next: Record<string, unknown>) => void = () => undefined;
  await page.routeWebSocket(/\/live$/, (ws) => {
    push = (next) => {
      ws.send(JSON.stringify({ type: "releases", releases: next }));
    };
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
  return (next) => {
    push(next);
  };
}

for (const [device, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${device} ${scheme}`, () => {
      test.use({ viewport, colorScheme: scheme });

      for (const [name, releases] of STATES) {
        test(`the board, ${name}`, async ({ page }) => {
          await openOffice(page, releases);
          await page.getByRole("tab", { name: /^(Control tower|Tower)$/ }).click({ timeout: 45_000 });
          await page.getByRole("button", { name: "Open the release board" }).click();
          const board = page.getByRole("dialog", { name: "Release board" });
          await expect(board.getByRole("region", { name: "Latest release" })).toContainText("v0.18.0");
          await expect(board.getByRole("region", { name: "History" })).toContainText("v0.17.0");
          // The latest release is not repeated in History, and the rest hides behind one button.
          await expect(board.getByRole("region", { name: "History" })).not.toContainText("v0.18.0");
          await expect(board.getByRole("button", { name: "Show older (1)" })).toBeVisible();
          if (name === "calm") {
            for (const gone of ["Held", "Unknown thread asked for a release"])
              await expect(board.getByRole("region", { name: gone })).toHaveCount(0);
          }
          if (name === "one-held-and-request")
            await expect(board.getByRole("button", { name: "Look at the card" })).toBeVisible();
          await page.waitForTimeout(300);
          await page.screenshot({ path: `${SHOTS}/release-board-${name}-${device}-${scheme}.png` });
        });
      }

      test("the card of a version that is already out", async ({ page }) => {
        // The card is open and waiting; then the same version goes out another way and the open card turns into
        // the Already published view (the real path), which closes by itself after ten seconds.
        const waiting = entry({ state: "ready", version: "v0.18.0" });
        const push = await openOffice(page, { ...base, open: [waiting] });
        await page.getByRole("tab", { name: /^(Control tower|Tower)$/ }).click({ timeout: 45_000 });
        await page.getByRole("button", { name: "Open the release board" }).click();
        await page
          .getByRole("dialog", { name: "Release board" })
          .getByRole("button", { name: "Review release" })
          .click();
        await expect(page.getByRole("dialog", { name: "Release v0.18.0" })).toBeVisible();
        push({
          ...base,
          open: [
            {
              ...waiting,
              settled: {
                at: Date.now() - 3_600_000,
                link: `https://github.com/${MINE}/releases/tag/v0.18.0`,
              },
            },
          ],
        });
        const card = page.getByRole("dialog", { name: /already published/ });
        await expect(card.getByRole("link", { name: /Open release/ })).toBeVisible();
        await expect(card.getByRole("button", { name: /^Release|Not now/ })).toHaveCount(0);
        await page.screenshot({ path: `${SHOTS}/release-card-settled-${device}-${scheme}.png` });
        await expect(card).toBeHidden({ timeout: 15_000 });
      });
    });
  }
}
