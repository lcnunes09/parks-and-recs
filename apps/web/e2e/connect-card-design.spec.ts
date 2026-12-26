import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Design check for the connect card and the Connections release lines (rosa-connect-new-repos, section 35 of the
 * approved drawing). The real office serves the page; only the release part of the snapshot is stood in for, because
 * a real connection needs a GitHub App. A press on the card is caught here and never sent on. It takes the same
 * pictures on every run, light and dark, desktop and phone, to put next to the drawing.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
});

test.afterAll(async () => {
  await office.remove();
});

const NOW = Date.now();
const base = { repo: "lcnunes09/next-game", kind: "waiting", checkedAt: NOW, asks: 1, since: NOW - 60_000 };
const CASES = {
  "a-install": {
    ...base,
    installed: "missing",
    list: "missing",
    rule: "unknown",
    missing: "not-installed",
    installUrl: "https://github.com/apps/rosa/installations/new",
  },
  "b-rule-being-made": { ...base, installed: "ok", list: "ok", rule: "missing", missing: "no-rule" },
  "e-free-plan": { ...base, installed: "ok", list: "ok", rule: "missing", missing: "plan-blocks-rule" },
  "g-skippable": { ...base, installed: "ok", list: "ok", rule: "missing", missing: "rule-skippable" },
  "h-connected": { repo: base.repo, kind: "connected", checkedAt: NOW, addedToList: true, madeRule: true },
} as const;

async function open(page: Page, card: Record<string, unknown>, presses: Record<string, unknown>[]) {
  await page.routeWebSocket(/\/live$/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((message) => {
      const text = String(message);
      if (text.includes('"type":"release"')) presses.push(JSON.parse(text) as Record<string, unknown>);
      else server.send(text);
    });
    server.onMessage((message) => {
      const parsed = JSON.parse(String(message)) as Record<string, unknown>;
      if (parsed.type === "snapshot") {
        parsed.releases = {
          open: [],
          held: [],
          done: [],
          history: [],
          projects: ["lcnunes09/parks-and-recs"],
          connecting: [card],
        };
        ws.send(JSON.stringify(parsed));
      } else ws.send(String(message));
    });
  });
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status").first()).toBeVisible();
}

const VIEWS = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "phone", width: 390, height: 844 },
] as const;
const SCHEMES = ["light", "dark"] as const;

for (const view of VIEWS) {
  for (const scheme of SCHEMES) {
    for (const [name, card] of Object.entries(CASES)) {
      test(`connect card ${name}, ${view.name} ${scheme}`, async ({ page }) => {
        const presses: Record<string, unknown>[] = [];
        await page.setViewportSize({ width: view.width, height: view.height });
        await page.emulateMedia({ colorScheme: scheme });
        await open(page, card, presses);
        await page.getByRole("tab", { name: /^(Control tower|Tower)/ }).click();
        const group = page.locator(".release-lines");
        await expect(group).toBeVisible();
        if (name === "a-install") {
          await group.scrollIntoViewIfNeeded();
          await page.screenshot({ path: `${SHOTS}/connect-${view.name}-${scheme}-connections-line.png` });
        }
        await group.getByRole("button", { name: /next-game/ }).click();
        const dialog = page.getByRole("dialog", { name: "Connect next-game" });
        await expect(dialog).toBeVisible();
        // Calm: never the orange of a Needs-you ask, one filled button at most, no Check again.
        await expect(dialog.getByText(/check again/i)).toHaveCount(0);
        if (name === "a-install") {
          await expect(dialog.getByRole("link", { name: "Open GitHub to install Rosa's App" })).toBeVisible();
          await expect(dialog.getByRole("button", { name: "Not now" })).toBeVisible();
        }
        await page.screenshot({ path: `${SHOTS}/connect-${view.name}-${scheme}-${name}.png` });
        if (name === "a-install") {
          await dialog.getByRole("button", { name: "Not now" }).click();
          await expect(dialog).toBeHidden();
          expect(presses).toEqual([
            { type: "release", action: "connect-not-now", id: "lcnunes09/next-game" },
          ]);
        }
      });
    }
  }
}
