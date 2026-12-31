import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pngSize } from "../scripts/icons/ico.ts";

/**
 * The office's own icon (add-office-icon). The browser finds it through index.html, and Vite copies
 * `public/` to the root of the built page, which the office serves without the key.
 */
const WEB = join(import.meta.dirname, "..");
const page = new DOMParser().parseFromString(readFileSync(join(WEB, "index.html"), "utf8"), "text/html");
const publicFile = (href: string): Buffer => readFileSync(join(WEB, "public", href.replace(/^\//, "")));
const link = (rel: string, type?: string): string => {
  const selector = type === undefined ? `link[rel="${rel}"]` : `link[rel="${rel}"][type="${type}"]`;
  const href = page.querySelector(selector)?.getAttribute("href");
  if (href == null) throw new Error(`index.html has no ${selector}`);
  return href;
};

describe("the office's icon", () => {
  it("names the tab", () => {
    expect(page.title).toBe("Parks & Recs office");
  });

  it("links the drawing, which is a square SVG of its own (no outside images)", () => {
    const svg = publicFile(link("icon", "image/svg+xml")).toString("utf8");

    expect(svg).toContain('viewBox="0 0 32 32"');
    expect(svg).not.toMatch(/href=|<image|<script|url\((?!#)/);
  });

  it.each([
    ["icon", "image/png", 32],
    ["apple-touch-icon", undefined, 180],
  ])("links a %s PNG of %s × %i pixels", (rel, type, size) => {
    expect(pngSize(publicFile(link(rel, type)))).toEqual({ width: size, height: size });
  });

  it("has a favicon.ico for browsers that ask for it without reading the page", () => {
    const ico = publicFile("favicon.ico");

    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(3);
  });

  it("colours the browser bar in the office's green", () => {
    expect(page.querySelector('meta[name="theme-color"]')?.getAttribute("content")).toBe("#2f8a5b");
  });

  it("names the office on a home screen, with icons that exist at the sizes they claim", () => {
    const manifest = JSON.parse(publicFile(link("manifest")).toString("utf8")) as {
      name: string;
      short_name: string;
      start_url: string;
      scope: string;
      display: string;
      icons: { src: string; sizes: string; type: string }[];
    };

    expect(manifest).toMatchObject({
      name: "Parks & Recs office",
      short_name: "Parks & Recs",
      start_url: "/",
      scope: "/",
      display: "standalone",
    });
    expect(manifest.icons.map((icon) => icon.sizes)).toEqual(["192x192", "512x512"]);
    for (const icon of manifest.icons) {
      const [width, height] = icon.sizes.split("x").map(Number);
      expect(pngSize(publicFile(icon.src)), icon.src).toEqual({ width, height });
    }
  });
});
