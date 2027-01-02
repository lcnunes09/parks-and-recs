import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Words are readable (spec: polish-office-ux, "Words and buttons are readable"): text needs a contrast of at least
 * 4.5:1 against its background, in light and in dark. The colours are read from styles.css itself, so a later
 * colour change cannot slip below that without this test failing.
 */
const CSS = readFileSync(join(process.cwd(), "src", "styles.css"), "utf8");
const MIN = 4.5;

/** The value of a custom property in the first (light) or the dark `:root` block. */
function token(name: string, scheme: "light" | "dark"): string {
  const dark = CSS.indexOf("@media (prefers-color-scheme: dark)");
  const block = scheme === "dark" ? CSS.slice(dark, CSS.indexOf("}", dark)) : CSS.slice(0, dark);
  const at = block.indexOf(`--${name}:`);
  const value =
    at < 0
      ? ""
      : block
          .slice(at + name.length + 3)
          .trimStart()
          .slice(0, 7);
  if (!/^#[0-9a-fA-F]{6}$/.test(value)) throw new Error(`--${name} is not set in the ${scheme} colours`);
  return value;
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const channel = parseInt(hex.slice(at, at + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

describe("contrast", () => {
  for (const scheme of ["light", "dark"] as const) {
    it(`the no-desk label and its note are readable (${scheme})`, () => {
      expect(ratio(token("slate", scheme), token("slate-soft", scheme))).toBeGreaterThanOrEqual(MIN);
      expect(ratio(token("muted", scheme), token("panel", scheme))).toBeGreaterThanOrEqual(MIN);
    });
  }

  for (const scheme of ["light", "dark"] as const) {
    it(`orange words are readable on the card and the page (${scheme})`, () => {
      const ink = token("orange-ink", scheme);
      expect(ratio(ink, token("panel", scheme))).toBeGreaterThanOrEqual(MIN);
      expect(ratio(ink, token("bg", scheme))).toBeGreaterThanOrEqual(MIN);
    });
  }

  for (const scheme of ["light", "dark"] as const) {
    it(`the violet Request label is readable (${scheme})`, () => {
      expect(ratio(token("request-ink", scheme), token("request-fill", scheme))).toBeGreaterThanOrEqual(MIN);
      expect(ratio(token("muted", scheme), token("panel", scheme))).toBeGreaterThanOrEqual(MIN);
    });
  }

  for (const scheme of ["light", "dark"] as const) {
    it(`the red word of a low need is readable (${scheme})`, () => {
      expect(ratio(token("low-ink", scheme), token("panel", scheme))).toBeGreaterThanOrEqual(MIN);
    });
  }

  it("the label on the orange Needs you button and the count is white on a fill dark enough to read", () => {
    expect(ratio("#ffffff", token("need-fill", "light"))).toBeGreaterThanOrEqual(MIN);
  });

  for (const scheme of ["light", "dark"] as const) {
    for (const status of ["conflicts", "failing", "running", "ready"] as const) {
      it(`the pull request ${status} chip's words are readable on their tint (${scheme})`, () => {
        const ink = token(`pr-${status}-ink`, scheme);
        const fill = token(`pr-${status}-fill`, scheme);
        expect(ratio(ink, fill)).toBeGreaterThanOrEqual(MIN);
        // Never the orange of something waiting on her.
        expect(ink.toLowerCase()).not.toBe(token("orange-ink", scheme).toLowerCase());
      });
    }
  }

  // The Board's Threads | Teammates switch: words on the track, and on the lifted pill of the chosen view.
  for (const scheme of ["light", "dark"] as const) {
    it(`the Board switch's words are readable, chosen or not (${scheme})`, () => {
      expect(ratio(token("seg-ink", scheme), token("seg-track", scheme))).toBeGreaterThanOrEqual(MIN);
      expect(ratio(token("seg-on-ink", scheme), token("seg-on-fill", scheme))).toBeGreaterThanOrEqual(MIN);
    });
  }

  // Feature step chips and status pills on Projects tab (light and dark mode >= 4.5:1).
  for (const scheme of ["light", "dark"] as const) {
    for (const step of ["done", "now", "ready", "todo"] as const) {
      it(`the feature step.${step} chip is readable (${scheme})`, () => {
        expect(
          ratio(token(`step-${step}-ink`, scheme), token(`step-${step}-bg`, scheme)),
        ).toBeGreaterThanOrEqual(MIN);
      });
    }

    it(`the waitfor and readyfor status pills are readable (${scheme})`, () => {
      expect(ratio(token("orange-ink", scheme), token("ask-tint", scheme))).toBeGreaterThanOrEqual(MIN);
      expect(
        ratio(token("install-green", scheme), token("install-green-soft", scheme)),
      ).toBeGreaterThanOrEqual(MIN);
    });
  }

  // The card's Project chip: solid soft yellow with near-black bold words, at least 7:1 in both looks.
  // The chip has one value for both looks (set once, in the light colours), so one check covers both.
  it("the Project chip's words are easy to read on its yellow in light and dark", () => {
    expect(
      ratio(token("project-chip-ink", "light"), token("project-chip-fill", "light")),
    ).toBeGreaterThanOrEqual(7);
    expect(CSS.slice(CSS.indexOf("@media (prefers-color-scheme: dark)"))).not.toMatch(
      /--project-chip-[a-z]+:/,
    );
  });
});
