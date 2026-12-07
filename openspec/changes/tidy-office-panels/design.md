# Design: Tidy the office panels

## Context

- Left column (`apps/web/src/App.tsx`, `styles.css`): `.side` is a flex column. Needs you is `flex: 0 1 auto;
  max-height: 40%` and shrinks first, so a long Team and Chat squeeze it to `min-height: 2.4rem`. Team and Chat are
  both `flex: 1 1 auto` and the whole section scrolls (the chat's `<ol class="log">` is not the scroller).
- Chat never sets `scrollTop`.
- Team row "for 12 min" is `since` (state start). `AgentDisplayState.lastHeardAt` already says when any note
  arrived.
- `projectNameFor(cwd)` (`packages/hooks/src/project-name.ts`) walks up to the folder holding `.git` and returns
  its basename, else the start folder's name. Cloud threads start in `/home/user` with the repo at
  `/home/user/<repo>`, so they report `user`.
- `projectsView(rows)` (web) builds cards only from each agent's deciding session, so a project with no current
  agent disappears.

## Decisions

### 1. Left column: Needs you never shrinks

- Needs you: `flex: 0 0 auto; max-height: 45%`, its list scrolls inside. Empty: one line "Nothing needs you right
  now" (already the words).
- Team and Chat open: `flex: 1 1 0; min-height: 7.5rem` so they split what is left evenly and each scrolls inside
  (Team list and chat log are the scrollers; fold headers stay sticky). Folded: `flex: none`.
- For you keeps `max-height: 30%`.
- Off the Office view the column is hidden (`display: none`) and pages are centred (no 380 px left padding).
  `Tabs` gets an optional trailing button "Needs you N" (orange, `aria-label="Needs you: N waiting"`) shown when
  `queue.count > 0` and the view is not Office; it switches to Office and unfolds Needs you. Count comes from
  `needsYouQueue`, the same as the tab title.

### 2. Chat follows the newest line

A small hook `useStickToBottom(ref, deps)`: before each update, the log is "at bottom" when
`scrollHeight - scrollTop - clientHeight < 30`. After the update, at bottom → scroll to bottom; otherwise count new
lines and show "↓ N new" (a button over the log's bottom edge). Scrolling to the bottom or pressing the button
clears the count. Filter changes scroll to the bottom. Reduced motion: no smooth scroll.

### 3. Quiet work

`QUIET_NEWS_MS = 3 min` in `office-model`. `quietFor(row, now)` returns minutes when the row's group is working
(not needs-you) and `now - lastHeardAt >= 3 min`, else undefined. Team row small print appends "· no news for
N min", dot gets class `stale` (hollow ring in the state colour, plus "no news lately" in its title for screen
readers). Agent card adds "Last news N min ago". Board and Projects reuse the same words. Pure function, tested
with a fixed clock.

### 4. Project names

Hook (`projectNameFor(cwd)`), first match wins:
1. Walk up for `.git`. If `.git` is a folder, read `.git/config` (capped at 64 KB), find `[remote "origin"]` `url`,
   take the last path segment without `.git` (works for `https://github.com/o/r.git` and `git@github.com:o/r.git`).
   No origin, or a name that fails the safe-name check: the repository folder's name. A `.git` file (worktree)
   uses the folder's name, as today.
2. No repository above the start folder: if exactly one direct child folder holds `.git`, use step 1 on it (cloud
   threads in `/home/user`).
3. The start folder's name, unless it is generic: `os.homedir()`, `/`, or a folder named `user`, `root`, `home`,
   `tmp`, `temp`. Then the hook reports the reserved id `unknown` (the id the reporter already uses when it has no
   usable name).
Only the name ever leaves, never the path, owner or host.

Office: the roster entry may carry `area: Email` (string, validated like a name). When a note's project is
`unknown` (or equals the start-folder fallback for an agent with an `area`) and its agent has an area, the office
shows the area. Resolution lives in one pure function, `projectLabel(raw, agent, renames)`, used by every screen,
so names are the same everywhere. `unknown` with no area shows "Other work".

Rename: a small table `project_names(raw TEXT PRIMARY KEY, name TEXT)` in the office's own SQLite (next to the
alerts), keyed by the resolved name the office computed before renaming (so renaming "Other work" keys on
`unknown`). The window sends `{ type: "rename_project", project, name }` after its key (name 1 to 40 characters,
letters, digits, spaces and `. _ : -`, no two projects the same, empty clears); the office answers every window
with `{ type: "project_names", names }`, also in the snapshot. The agents' notes are never changed. Display names
are escaped as text like every other name.

### 5. Projects remembers

Core: `projectsHeard(engine)` returns `{ name, lastNoteAt }[]` from the sessions the engine already rebuilds from
the history. The server sends it with the snapshot and on change (a `projects` window message, same shape) so windows can
list idle projects. Web `projectsView(rows, heard, now)` merges current agents with heard projects, drops those
older than 30 days, sorts by "has someone now", then newest note. Cards without agents say "Last work 2 h ago".
No new storage: it comes from the history the office already keeps (the 30-day window bounds the list).

### 6. Control tower

- The house rule line is removed by #193. The plan meter banner becomes one `.facts` line of quiet pills.
- Column "Needs your OK" → "Asks you before", values as small chips; "Nothing" muted. Lede states these are
  standing rules and that current asks are in Needs you.
- "Can use" → "Tools": a single entry shows as text; several show as `<details><summary>6 tools</summary>`. Rows
  `white-space: nowrap` except the chips cell.

### 7. Where the answer is

- Hook: in the cloud, `CLAUDE_CODE_REMOTE_SESSION_ID` (seen as `cse_` + 26 letters and digits; not documented, read
  best effort like `CLAUDE_CODE_ENTRYPOINT`) becomes the allow-listed field `threadId` when it matches
  `^cse_[A-Za-z0-9]{10,40}$`; otherwise it is left out.
- Core keeps the latest `threadId` per session, exposed on `AgentDisplayState` for cloud sessions.
- Web builds `https://claude.ai/code/session_<id without cse_>` itself (never a URL from a note), opened with
  `rel="noopener noreferrer"`. For you and the card show "Open the thread" when known; otherwise the words of where
  it runs ("In a Claude cloud thread"). "Show me" stays for selecting the agent in the room.

### 8. One true model

`modelOf(row)` today falls back to the roster's model when the session did not report one, which made the card say
"Sonnet 5.5 (team default)" for a cloud thread on Opus. New order: the session's reported model, else the newest
model in the agent's work tokens today (`work.byModel`, from the session log), marked "from the session log", else
undefined ("Not reported"). The roster's model shows only as "Set in the roster: Sonnet 5.5" when it differs.
Chips, alerts and the card read the same function, so they agree.

## Risks

- Old notes keep project "user": it shows as a past project until 30 days pass. Accepted (no data rewrite).
- `projects` is a new window message: older windows ignore it (checked: `office-connection.ts` only accepts the
  message types it knows).
- Overlap: #193 touches `TeamList.tsx` (rule line); #195 adds Needs you items. Layout work is CSS and `App.tsx`,
  so conflicts are small; whichever merges second merges main in.

## Build order (small PRs)

1. Left column + chat follows + Needs you on the tabs (web only).
2. Quiet work (web only).
3. Project names from the repository (hooks) + Projects remembers (core, server, web).
4. Control tower (web only).
5. Rename a project (office table, window message, card control) and the `area` roster field.
6. Where the answer is (hooks, core, web) and one true model (web).
