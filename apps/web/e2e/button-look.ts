import { expect, type Page } from "@playwright/test";

/**
 * Shared guard: no visible button may wear the browser's own grey button look.
 *
 * A button with no rule of its own shows the browser's grey fill and 2px ridge. This helper does not name any
 * button. It makes a bare, unstyled button on the spot and fails when any visible button still shares the
 * browser's fill OR the browser's border style, so a half-styled button (a border but still the grey fill, or the
 * other way round) is caught too. It checks whatever is on the page when it is called, so a spec that opens
 * another view (a pop-up, an editor) calls it again after opening that view.
 */
export async function expectNoBrowserButtons(page: Page): Promise<void> {
  const result = await page.evaluate(() => {
    const bare = document.body.appendChild(document.createElement("button"));
    const plain = getComputedStyle(bare);
    const browser = { background: plain.backgroundColor, border: plain.borderTopStyle };
    bare.remove();
    const buttons = [...document.querySelectorAll("button")].filter(
      (b) => b.getBoundingClientRect().width > 0,
    );
    const unstyled = buttons
      .filter((b) => {
        const s = getComputedStyle(b);
        return s.backgroundColor === browser.background || s.borderTopStyle === browser.border;
      })
      .map((b) => `${b.textContent.trim() || b.getAttribute("aria-label") || "(no name)"} [${b.className}]`);
    return { checked: buttons.length, unstyled };
  });
  expect(result.checked).toBeGreaterThan(0);
  expect(result.unstyled).toEqual([]);
}
