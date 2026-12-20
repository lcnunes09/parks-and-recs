# Ready-to-merge pill: design check

Screenshots of the real page (browser test `apps/web/e2e/ready-to-merge-design.spec.ts`, GitHub's reading stood in
for) against the approved drawing, idea B of section 24 of the Team Area Threads page. Files are named
`<device>-<light|dark>-ready-<0|1|3|8>-<closed|list>.png`: the pill shut, and the list open.

## Matches the drawing

- Soft green pill with a tick, "N ready to merge" (phone: "N ready"), hidden at 0.
- List headed "Ready to merge" with the number of pull requests, four entries then "+N more", number badge,
  repository, an "Open on GitHub" link, and a short line on what the office can and cannot know.
- Tab title "✓ N · Parks & Recs office", next to (never added to) the "(N)" needs-you count.
- Light and dark use the existing "Ready to merge" green of the row chip; nothing is orange.

## Deliberate differences

1. **Beside the tabs, not inside them.** The pill is its own capsule at the end of the top bar. The tab list holds
   only tabs, so screen readers keep reading it as a list of views.
2. **Phone: above the row of views.** The office has no header on pages other than the Office, so a header pill
   would not be on every page. On a phone the pill sits just above the bottom row of views, opposite the
   Needs you button, and the list opens as a sheet above it.
3. **"read N min ago", not "checks passed N min ago".** The office knows when it last read GitHub, not when checks
   finished (sign-off point 2 of the proposal).
4. **"Pull request N" when no thread owns it.** The office keeps no pull request titles (sign-off point 3). When a
   thread owns the pull request its title shows and links to the thread.
5. **At 0 there is nothing at all.** The drawing's states strip also showed quiet text, "nothing waiting"; the spec
   says no pill and no placeholder, so the bar looks as it does today.
6. **Extras beyond the drawing:** an entry shows "Merged" for one refresh; the heading counts "1 pull request" in
   the singular.
