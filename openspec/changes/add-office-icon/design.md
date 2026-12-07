# Design: Give the office its own icon

## Decisions

1. **One drawing, several files.** `apps/web/public/favicon.svg` is the source: a 32 × 32 grid with every
   shape on even coordinates, so at 16 px each edge lands on a whole pixel and stays sharp. Its colours come from
   the 3D office and the page (`--green` #2f8a5b tile, lot grass #86bd62, wall #f1ece2, roof #e8541a, lit
   windows #f2c94c, door #6e5039, trunk #7a5634). Hand-drawn here; no third-party artwork.
2. **Fallbacks are made from the SVG, not drawn twice.** `scripts/render-icons.ts` opens the SVG in the
   Chromium that the browser tests already use (Playwright, an existing dev dependency) and writes
   `favicon-32.png`, `apple-touch-icon.png` (180, square: iOS rounds the corners), `icon-192.png`,
   `icon-512.png`, and a `favicon.ico` holding 16, 32 and 48 px PNGs (the ICO header is a few bytes written
   by hand, so no image library is needed). The PNGs are committed, so a build needs no browser. A unit test
   fails if any file is missing or has the wrong size, and the script is run again whenever the SVG changes.
3. **Served as part of the page.** Vite copies `apps/web/public/` to the root of `dist/`, and the office
   already serves `dist/` to anyone on this computer without the key (the key guards activity, not the page).
   No server code changes. The page's content security policy already allows images and the manifest from
   the office itself (`img-src 'self'`, `default-src 'self'`).
4. **`index.html` links**: `icon` SVG (modern browsers), `icon` 32 px PNG and `favicon.ico` (older ones and
   the default `/favicon.ico` request), `apple-touch-icon`, `manifest`, and `theme-color` #2f8a5b. The
   manifest (`site.webmanifest`) gives `name` "Parks & Recs office", `short_name` "Parks & Recs", the 192 and
   512 icons, `start_url` "/" and `display` "browser", so adding it to a home screen just opens the office in
   the browser, with the remembered key, and changes nothing else.

## Testing

- Web unit test: `index.html` links each icon, every linked file exists with the right pixel size, and the
  manifest names the office and its icons.
- Server test: `/favicon.svg`, `/favicon.ico`, `/apple-touch-icon.png` and `/site.webmanifest` are served
  without a key with the right content types.
- Browser test: the real office's tab icon loads (HTTP 200) and the title is "Parks & Recs office"; the design
  check adds a picture of the icon at tab sizes.
