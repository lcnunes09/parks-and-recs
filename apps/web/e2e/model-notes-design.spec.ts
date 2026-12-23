import { expect, test, type Page } from "@playwright/test";
import { TestOffice } from "./office.ts";

/**
 * Design check for the small model warning (approve-model-changes, task 7.11).
 * It takes the same screenshots on every run, light and dark, desktop and phone, so a reviewer can look at them.
 * It checks the facts a picture cannot prove: the Models group is there above the projects, it says which thread
 * uses which model, its only button is Dismiss, and Dismiss hides one warning and nothing else. How it looks is a
 * human call.
 */
const office = new TestOffice();
const SHOTS = "design-shots";

test.describe.configure({ timeout: 120_000 });

test.beforeAll(async () => {
  test.setTimeout(90_000);
  await office.start();
  // Two threads of one project on Opus, and a third, in the cloud.
  await office.post("session_started", "builder", {
    sessionId: "note-1",
    project: "next-game",
    model: "claude-opus-5-5",
    sessionName: "Builder: sync visibility",
  });
  await office.post("tool_started", "builder", { sessionId: "note-1", project: "next-game", tool: "Bash" });
  await office.post("session_started", "reviewer", {
    sessionId: "note-2",
    project: "next-game",
    model: "claude-opus-5-5",
    sessionName: "Reviewer: check the sync",
  });
  await office.post("session_started", "spec-writer", {
    sessionId: "note-3",
    project: "hub-site",
    model: "claude-fable-5-2",
    runsIn: "cloud",
    threadId: "thread-3",
    pullRequest: "lcnunes09/hub-site#16",
  });
});

test.afterAll(async () => {
  await office.remove();
});

async function open(page: Page): Promise<void> {
  await page.goto(`${office.address}#key=${office.key}`);
  await expect(page.getByRole("status")).toBeVisible();
}

const VIEWS = [
  // Tall windows, so the whole group fits the fixed-height column and the picture shows every note.
  { name: "desktop", width: 1440, height: 1500 },
  { name: "phone", width: 390, height: 1700 },
] as const;
const SCHEMES = ["light", "dark"] as const;

for (const view of VIEWS) {
  for (const scheme of SCHEMES) {
    test(`models group, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);

      const models = page.getByRole("region", { name: "Models" });
      await expect(models).toBeVisible();
      await expect(models).toContainText("3 warnings");
      await expect(models).toContainText("Using Opus 5.5, not your default Sonnet 5.5");
      // Two warnings whole, the third behind "Show 1 more".
      await expect(models.getByRole("button", { name: "Show 1 more" })).toBeVisible();
      // One button on a warning, and it is Dismiss: no allow, no help, no Copy, no plan-limit line.
      await expect(models.getByRole("button", { name: /allow|copy|keep the rule/i })).toHaveCount(0);
      await expect(models.getByRole("button", { name: "Dismiss" })).toHaveCount(2);
      await expect(models).not.toContainText(/plan limit|nothing (is|has) stopped/i);
      // The Models group sits above the project groups.
      const order = await page.evaluate(() => {
        const notes = document.querySelector(".model-notes");
        const group = document.querySelector(".thread-group");
        // On a phone the project groups fold away until asked for, so there is nothing to sit above.
        if (!notes) return "missing";
        if (!group) return "above";
        return notes.compareDocumentPosition(group) & Node.DOCUMENT_POSITION_FOLLOWING ? "above" : "below";
      });
      expect(order).toBe("above");
      await models.scrollIntoViewIfNeeded();
      await models.screenshot({ path: `${SHOTS}/model-notes-${view.name}-${scheme}.png` });

      await models.getByRole("button", { name: "Show 1 more" }).click();
      // The row with a project chip, a pull request badge and a thread link: the one that crowded a narrow column.
      await expect(models.getByRole("link", { name: "PR 16" })).toBeVisible();
      await models.screenshot({ path: `${SHOTS}/model-notes-${view.name}-${scheme}-links.png` });
      await expect(models.getByText("Using Fable 5.2, not your default Sonnet 5.5")).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/model-notes-${view.name}-${scheme}-page.png` });
    });
  }
}

test("dismissing one warning hides only it and records nothing in the Control tower", async ({ page }) => {
  await open(page);
  const models = page.getByRole("region", { name: "Models" });
  await models.getByRole("button", { name: "Dismiss" }).first().click();
  await expect(models).toContainText("2 warnings");
  await page.getByRole("tab", { name: /^(Control tower|Tower)/ }).click();
  await expect(page.getByRole("region", { name: "Your model approvals" })).not.toContainText(
    /may use Opus 5.5/,
  );
});

/**
 * The look of the two small buttons on a warning (task 7.12): a quiet outlined pill, never the browser's own button.
 * Computed styles are facts a script can read, so they are checked here, light and dark, column and phone.
 */
for (const view of VIEWS) {
  for (const scheme of SCHEMES) {
    test(`Dismiss and Show more are quiet outlined pills, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);
      const models = page.getByRole("region", { name: "Models" });
      const buttons = [
        models.getByRole("button", { name: "Dismiss" }).first(),
        models.getByRole("button", { name: "Show 1 more" }),
      ];
      for (const button of buttons) {
        await expect(button).toBeVisible();
        const look = await button.evaluate((el) => {
          const s = getComputedStyle(el);
          const hit = getComputedStyle(el, "::after");
          const box = el.getBoundingClientRect();
          return {
            background: s.backgroundColor,
            borderWidth: s.borderTopWidth,
            borderStyle: s.borderTopStyle,
            radius: parseFloat(s.borderTopLeftRadius),
            fontSize: s.fontSize,
            fontFamily: s.fontFamily,
            height: box.height,
            hitHeight: parseFloat(hit.height),
          };
        });
        // No fill, a thin solid line, a pill, the app's own 12px font, about 28px tall.
        expect(look.background).toBe("rgba(0, 0, 0, 0)");
        expect(look.borderWidth).toBe("1px");
        expect(look.borderStyle).toBe("solid");
        expect(look.radius).toBeGreaterThanOrEqual(14);
        expect(look.fontSize).toBe("12px");
        expect(look.fontFamily).not.toMatch(/^Arial/);
        expect(look.height).toBeGreaterThanOrEqual(28);
        expect(look.height).toBeLessThan(32);
        // The tap area reaches 44px without the button looking bigger.
        expect(look.hitHeight).toBeGreaterThanOrEqual(44);
      }
    });
  }
}

/**
 * Why this guard exists: a button with no rule of its own shows the browser's grey button (square, filled, 2px
 * ridge), and that has slipped through before on Dismiss. So this does not name a button. It compares every visible
 * button in the office with a bare, unstyled one made on the spot, and fails when any of them still looks like it.
 * Any new button without a style of its own, anywhere on the page, fails here.
 */
for (const view of VIEWS) {
  for (const scheme of SCHEMES) {
    test(`no button wears the browser's own grey look, ${view.name} ${scheme}`, async ({ page }) => {
      await page.setViewportSize({ width: view.width, height: view.height });
      await page.emulateMedia({ colorScheme: scheme });
      await open(page);
      await expect(
        page.getByRole("region", { name: "Models" }).getByRole("button", { name: "Dismiss" }).first(),
      ).toBeVisible();
      const result = await page.evaluate(() => {
        const bare = document.body.appendChild(document.createElement("button"));
        const plain = getComputedStyle(bare);
        const look = (s: CSSStyleDeclaration): string =>
          [s.backgroundColor, s.borderTopStyle, s.borderTopWidth].join("|");
        const browserLook = look(plain);
        bare.remove();
        const buttons = [...document.querySelectorAll("button")].filter(
          (b) => b.getBoundingClientRect().width > 0,
        );
        const unstyled = buttons
          .filter((b) => look(getComputedStyle(b)) === browserLook)
          .map(
            (b) => `${b.textContent.trim() || b.getAttribute("aria-label") || "(no name)"} [${b.className}]`,
          );
        return { checked: buttons.length, unstyled };
      });
      expect(result.checked).toBeGreaterThan(5);
      expect(result.unstyled).toEqual([]);
    });
  }
}

test("the Dismiss button shows a clear focus ring from the keyboard", async ({ page }) => {
  await open(page);
  const dismiss = page
    .getByRole("region", { name: "Models" })
    .getByRole("button", { name: "Dismiss" })
    .first();
  await dismiss.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  const ring = await dismiss.evaluate((el) => {
    const s = getComputedStyle(el);
    return { width: parseFloat(s.outlineWidth), style: s.outlineStyle };
  });
  expect(ring.style).toBe("solid");
  expect(ring.width).toBeGreaterThanOrEqual(2);
});
