# Proposal: Give the office its own icon

## Why

Among your browser tabs, the office shows a plain grey globe (2026-12-07). That is the browser saying "this page
has no icon". With several tabs open, or the office pinned, you can't tell which tab is the office without
hovering over it.

## What Changes

- **A small icon of the office.** A cream office building with a red roof and lit windows, a low-poly tree and
  green grass, on the office's green, as a rounded square. It uses the same colours as the 3D office, so it looks
  like a tiny piece of it. It is drawn to stay readable at the smallest tab size (16 pixels).
- **The tab is named.** The tab keeps the title "Parks & Recs office" next to the icon.
- **The same icon everywhere a browser asks for one:** the tab, bookmarks, the browser's history, and the home
  screen if you add the office to a phone or tablet ("Parks & Recs" under the icon).
- **No key needed for the icon.** The browser fetches the icon without the private link, the same way it fetches
  the page itself. The icon shows nothing about your agents or work, so this reveals nothing.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `office-view`: the office window has its own icon and name in the browser.

## Impact

- The office page: the icon files and the lines that point the browser at them.
- The design reference gets the icon, so later changes keep it.
- No new dependency, nothing sent anywhere, no change to what the office stores.
- Harness: none. The icon is the same whatever agents run and wherever they run.
