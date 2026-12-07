/**
 * Makes the office's PNG and .ico icons from the one drawing, `public/favicon.svg`, so they never drift apart.
 * Run it after changing the drawing: `npm run icons -w @parks-and-recs/web`. The files it writes are committed,
 * so building the office never needs a browser.
 *
 * It draws with the Chromium that the browser tests already use (Playwright), so it adds no dependency.
 */
import { chromium } from "@playwright/test";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { icoFromPngs } from "./icons/ico.ts";

const PUBLIC = join(import.meta.dirname, "..", "public");
const svg = readFileSync(join(PUBLIC, "favicon.svg"), "utf8");
/** The same drawing without the rounded corners. */
const squareSvg = svg.replace('rx="7"', 'rx="0"');

/**
 * Each PNG the page or the manifest links, by pixel size. Phones round the home-screen icon's corners themselves
 * (and fill see-through corners with black), so that one is drawn square.
 */
const PNGS = [
  { name: "favicon-32.png", size: 32, square: false },
  { name: "apple-touch-icon.png", size: 180, square: true },
  { name: "icon-192.png", size: 192, square: false },
  { name: "icon-512.png", size: 512, square: false },
];
/** The sizes inside favicon.ico, for browsers that ask for it without reading the page. */
const ICO_SIZES = [16, 32, 48];

const browser = await chromium.launch(
  process.env.PLAYWRIGHT_CHROMIUM_PATH ? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH } : {},
);
try {
  const page = await browser.newPage();

  /** The drawing at `size` pixels, on a transparent background. */
  const draw = async (size: number, square = false): Promise<Buffer> => {
    await page.setViewportSize({ width: size, height: size });
    await page.setContent(
      `<style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${square ? squareSvg : svg}`,
    );
    return page.screenshot({ omitBackground: true });
  };

  for (const { name, size, square } of PNGS) {
    // eslint-disable-next-line security/detect-non-literal-fs-filename -- fixed names from the list above, in public/
    writeFileSync(join(PUBLIC, name), await draw(size, square));
  }
  const icoImages: Buffer[] = [];
  for (const size of ICO_SIZES) icoImages.push(await draw(size));
  writeFileSync(join(PUBLIC, "favicon.ico"), icoFromPngs(icoImages));
  console.log(`Icons written to ${PUBLIC}`);
} finally {
  await browser.close();
}
