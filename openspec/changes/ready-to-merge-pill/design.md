# Design: ready-to-merge pill in the top bar

## Context

- `show-pull-request-health` (PRs 384 and 408) already reads each open pull request's health from GitHub
  (read-only) and exposes the pure rule `pullRequestHealth(record)`, which returns `ready` when checks passed and
  the pull request merges cleanly. Row chips, the Board line and the wording of the "look at this pull request"
  line all use it.
- The top bar is one component shared by every page, so a pill there is on every page with no per-page work.
- The tab title already carries a count for things that need the owner (`add-needs-you-alert`).

## Decisions

1. **One selector, no new calculation.** A pure `readyToMergePullRequests(readings, now)` in core returns the open,
   non-draft records for which `pullRequestHealth` says `ready`, newest reading first. It applies the same
   freshness rule (`old` or `not_connected` returns none). The pill, the list and the tab title all read this one
   result, so they cannot disagree with the rows.
2. **Merged-for-one-refresh.** The web keeps the previous list in memory. A record that was in it and now reads
   `merged` is kept once with a `merged` flag for one reading, then dropped. A record that is gone, closed or no
   longer `ready` is dropped silently. Nothing is stored on disk.
3. **Arrival pulse.** The pill compares the new set of keys (`owner/repo#n`) with the previous set; any new key
   after the first reading triggers one CSS animation class, removed on `animationend`. It is guarded by
   `prefers-reduced-motion`. No audio, no `aria-live` announcement (a change stays silent for screen readers).
4. **Never counted elsewhere.** `needsYouQueue`, the header Needs you count, the lantern, the N key handler and the
   sound player never import the selector. A test pins that adding ready records changes none of them.
5. **Tab title.** One `useDocumentTitle` rule composes: ready part (`✓ N`) and the existing needs-you part, each
   independent, then the office name. Order: needs-you count first as today, then the ready part. The ready part is
   absent at 0, when the reading is old or not connected, and while the page is closed (there is no background
   process; the honest limit is stated in the list).
6. **Entry content without storing titles.** The reader deliberately keeps no pull request title. Entries show the
   owning thread's title (looked up by the same `owner/repo#n` key as the badge) or "Pull request N". "Read N min
   ago" uses the existing per-record reading time (task 4 of `show-pull-request-health`), not the time checks
   passed, which the office does not know.
7. **List behaviour.** A disclosure button (`aria-expanded`, `aria-controls`) opening a non-modal popover: Escape
   and outside-press close it and return focus to the pill; entries are links (`rel="noopener noreferrer"`, new tab);
   four shown then "+N more" which expands in place. On a phone the pill sits in the header and the list is a
   full-width sheet under it. Light and dark values come from the existing soft green token, with the drawing's
   contrast figures as the floor.
8. **Fails closed.** Selector input is the existing reading status; anything but a fresh, connected reading yields an
   empty result, which hides the pill. Hiding is not "zero": the Control tower note covers why.
9. **Reuse.** The list entry reuses the pull request line parts (badge, repository) from
   `PullRequestLine` rather than duplicating them. The pill is a small presentational component fed by the
   selector (single responsibility: selector decides, component draws).

## Security

Nothing new is read from GitHub, so token scope is unchanged. Links open GitHub pages for repositories the owner
already lists; they are built from the `owner/repo#n` key, validated against `^[\w.-]+/[\w.-]+#\d+$` before use, so
no stored text becomes a URL. Entry text is rendered as text, never as HTML.

## Risks

- A just-turned-green pull request can take minutes to show (reader pace); stated in the list.
- Tab title only updates while the page is open; stated in the list.
- Wording difference from the drawing ("read" vs "checks passed") is a sign-off point.
