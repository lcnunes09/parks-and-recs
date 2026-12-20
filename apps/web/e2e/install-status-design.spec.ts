import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * The install status of a published release (release-install-status), in the real page: the "Install file"
 * section on the done Release card and the same block in the Releases table, in light and dark, on a desktop and a
 * phone. The real office serves everything but the release part, which is stood in for (a real release needs a
 * GitHub App). A press is caught here and never sent on, so nothing can be published or read from GitHub.
 */
const office = new TestOffice();
const SHOTS = "design-shots";
const REPO = "lcnunes09/parks-and-recs";

test.describe.configure({ timeout: 40_000 });

test.beforeAll(async () => {
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

const MIN = 60_000;
const published = new Date().setHours(10, 44, 0, 0);
const CARD = {
  id: "r1",
  repo: REPO,
  version: "v0.17.0",
  sha: "4f2a9c1".padEnd(40, "0"),
  notes: "## New\n- Teammates join and leave the office when threads get busy",
  state: "ready",
  checks: [{ id: "main-green", ok: true, reason: "The main line passes its required checks." }],
  releaseWorkflows: [],
  immutableReleases: false,
  lastTag: "v0.16.0",
  suggested: true,
};

type Install = Record<string, unknown>;
const install = (change: Install = {}): Install => ({
  tag: "v0.17.0",
  status: "building",
  publishedAt: Date.now() - 2 * MIN,
  checkedAt: Date.now() - 20_000,
  lastLookAt: Date.now() - 20_000,
  watching: true,
  busy: false,
  buildUrl: `https://github.com/${REPO}/actions`,
  ...change,
});

const STATES: readonly (readonly [string, Install])[] = [
  ["building", install()],
  ["ready", install({ status: "ready", watching: false })],
  [
    "missing-looking",
    install({ status: "missing", publishedAt: Date.now() - 23 * MIN, lastLookAt: Date.now() - MIN }),
  ],
  [
    "missing-stopped",
    install({
      status: "missing",
      watching: false,
      publishedAt: Date.now() - 40 * MIN,
      stoppedAt: Date.now() - 10 * MIN,
      lastLookAt: Date.now() - 10 * MIN,
    }),
  ],
  ["installed", install({ status: "installed", watching: false })],
  ["offline", install({ error: "unreachable", checkedAt: Date.now() - 6 * MIN })],
  ["refused", install({ error: "refused", watching: false })],
];

const base = {
  open: [CARD],
  held: [],
  history: [
    {
      at: published,
      action: "publish",
      repo: REPO,
      version: "v0.17.0",
      approval: "card",
      result: "published",
    },
  ],
  projects: [REPO],
  asked: [],
  askedDropped: 0,
  refusedToday: 0,
  computerName: "Home-PC",
};

async function open(page: Page) {
  const presses: Record<string, unknown>[] = [];
  let socket: { send(data: string): void } | undefined;
  await page.routeWebSocket(/\/live$/, (ws) => {
    const server = ws.connectToServer();
    socket = ws;
    ws.onMessage((message) => {
      const text = String(message);
      if (text.includes('"type":"release"')) presses.push(JSON.parse(text) as Record<string, unknown>);
      else server.send(text);
    });
    server.onMessage((message) => {
      const parsed = JSON.parse(String(message)) as Record<string, unknown>;
      if (parsed.type === "snapshot") {
        parsed.releases = { ...base, done: [] };
        ws.send(JSON.stringify(parsed));
      } else ws.send(String(message));
    });
  });
  await page.goto(`${office.address}#key=${office.key}`);
  await page
    .getByRole("button", { name: /^Review/ })
    .first()
    .click();
  /** The office finished the release: the open card becomes a done one, with this install status. */
  const finish = (block: Install | undefined) => {
    const done = {
      ...CARD,
      state: "done",
      link: `https://github.com/${REPO}/releases/tag/v0.17.0`,
      ...(block === undefined ? {} : { install: block }),
    };
    socket?.send(
      JSON.stringify({
        type: "releases",
        releases: {
          ...base,
          open: [],
          done: [done],
          ...(block === undefined ? {} : { installs: { [REPO]: block } }),
        },
      }),
    );
  };
  return { presses, finish };
}

/** Contrast ratio (WCAG) of the words of the status on its own background, read from the real page. */
async function contrast(page: Page): Promise<number> {
  return page.evaluate(() => {
    const channels = (css: string): number[] => (css.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const lin = (v: number) => {
      const x = v / 255;
      return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
    };
    const lum = ([r = 0, g = 0, b = 0]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    const box = document.querySelector(".install-status");
    if (box === null) return 0;
    const style = getComputedStyle(box);
    const a = lum(channels(style.color));
    const b = lum(channels(style.backgroundColor));
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  });
}

for (const [device, viewport] of [
  ["desktop", { width: 1440, height: 900 }],
  ["phone", { width: 390, height: 844 }],
] as const) {
  for (const scheme of ["light", "dark"] as const) {
    test.describe(`${device} ${scheme}`, () => {
      test.use({ viewport, colorScheme: scheme });
      const shot = (page: Page, name: string) =>
        page.screenshot({ path: `${SHOTS}/${device}-${scheme}-install-${name}.png` });

      test("every status on the done card, quiet, with its own words and icon", async ({ page }) => {
        // Seven looks, each with a screenshot: the room is drawn in software on CI, so this one needs more time.
        test.setTimeout(150_000);
        const { finish } = await open(page);
        for (const [name, block] of STATES) {
          finish(block);
          const card = page.getByRole("dialog").or(page.locator(".release-card")).first();
          const status = card.locator(".install-status").first();
          await expect(status).toBeVisible();
          // Never the orange of an ask, always an icon.
          expect(await status.getAttribute("class")).toMatch(/\b(slate|green)\b/);
          await expect(status.locator("svg[aria-hidden='true']").first()).toBeVisible();
          expect(await contrast(page)).toBeGreaterThanOrEqual(4.5);
          await page.waitForTimeout(150);
          await shot(page, `card-${name}`);
        }
      });

      test("Check again presses once, shows the working look, and sends nothing but the quiet press", async ({
        page,
      }) => {
        const { presses, finish } = await open(page);
        finish(STATES[2]?.[1]);
        const button = page.getByRole("button", { name: "Check again" });
        await button.click();
        await expect(page.getByRole("button", { name: /Checking/ })).toBeDisabled();
        await expect(page.locator(".install-status")).toContainText("Reading the release on GitHub…");
        await page.waitForTimeout(200);
        await shot(page, "card-checking");
        expect(presses).toEqual([{ type: "release", action: "check-install", id: "r1" }]);
      });

      test("the Releases table shows the same status, with the same button", async ({ page }) => {
        const { presses, finish } = await open(page);
        finish(STATES[2]?.[1]);
        await page.getByRole("button", { name: "Done" }).click();
        await page.getByRole("tab", { name: /^(Control tower|Tower)/ }).click();
        const table = page.getByRole("region", { name: "Releases" });
        await expect(table.locator(".install-status")).toContainText("The install file did not appear");
        await table.scrollIntoViewIfNeeded();
        await page.waitForTimeout(200);
        await shot(page, "table-missing");
        await table.getByRole("button", { name: "Check again" }).click();
        expect(presses).toEqual([{ type: "release", action: "check-install", id: REPO }]);
        await shot(page, "table-checking");
      });

      test("the status adds nothing to Needs you", async ({ page }) => {
        const { finish } = await open(page);
        finish(STATES[1]?.[1]);
        await expect(page.getByRole("button", { name: /Needs you \d/ })).toHaveCount(0);
      });
    });
  }
}
