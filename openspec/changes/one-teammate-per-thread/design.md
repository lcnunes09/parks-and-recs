# Design

## Context

- The reporter (`packages/hooks/src/to-event.ts`) sets `agentId` to `DEFAULT_AGENT` ("generalist", Sam) for every
  main-session note, and to a roster id only for a helper whose `agent_type` is on the roster.
- The engine (`packages/core/src/state/engine.ts`) keys sessions by `[agentId, sessionId]`;
  `derive-agent-states.ts` folds all of an agent's sessions into one status (most urgent wins). So N threads
  all become Sam's N sessions.
- Cloud notes come through the relay and are marked "runs in the cloud" (`cloud-origin.ts`). Cloud sessions only
  report from parks-and-recs today, because the hooks live in that repository's `.claude/settings.json`, plus
  the `cloud-hooks.ts` setup line for project threads (change `report-from-any-start-folder`).
- Team helper definitions live in `team/agents/*.md`; nothing installs them in `~/.claude/agents` or in the cloud.
- `one-office`: several offices read the same notes from the relay, so any choice must be a pure function of
  the notes, not of arrival time on one computer.

## Goals / Non-Goals

**Goals:** one teammate per concurrent thread; best-effort role fit; stable for the thread's life; same answer
on every office; global setup per computer and per cloud environment.

**Non-Goals:** making a thread actually run with a teammate's instructions; reading prompts or titles to
guess the work; other cloud environments than the ones the owner sets up.

## Decisions

1. **The office assigns, not the reporter.** Only the office knows who is busy across all computers and the
   cloud. The reporter keeps sending main-session notes as `generalist` (with a new optional `kind`); a new pure
   module `packages/core/src/team/thread-seating.ts` maps `(sessionId) → teammate` before the engine applies the
   note. The engine and the view are unchanged: they already handle one agent with sessions.
   - Alternative: the reporter picks a teammate. Rejected: it can't see other computers' or cloud threads, so
     two threads would collide.
2. **Deterministic seating.** Assignment is computed from the notes ordered by `occurredAt`, ties by
   `sessionId`, so every office and every replay gives the same result ("Same history, same picture").
   A seating is released on `session_finished` or after 30 minutes with no note (same clock the Cloud crew uses).
3. **Order of choice** for a new main session:
   1. its `kind` maps to a teammate (`KIND_TO_TEAMMATE`, one table) and that teammate is free;
   2. else the first free teammate in `thread_order` from `team/roster.yaml`
      (default: generalist, builder, spec-writer, reviewer, qa-tester, ux-designer, release-keeper);
   3. else an **extra teammate**: the first unused name in `EXTRA_NAMES` (Nova, Juno, Milo, Ada, Theo, Lux, Kai,
      Bea, then "Nova 2"…), a look seeded from the session id (deterministic, same on every office), and a desk
      from the new-hires pod (`FIRST_HIRE_SEAT` = 8 up, via `assignSeats`). Extras are never written to
      `team/roster.yaml`, get no fun wallet (0 tokens), and are removed with their seating. Their id is
      `extra:<name>`, so it can never clash with a roster id.
   The seating function takes a "regular team" pool: the build team for Claude, `[codex]` for Codex (PR #190).
   One rule, one function, a pool per tool (Open/Closed).
   Default `KIND_TO_TEAMMATE`: spec, docs → spec-writer; feat, fix, refactor, perf → builder; test → qa-tester;
   build, ci, chore, release → release-keeper. Open/Closed: both are data, not branches.
   - A seating is fixed at the thread's first note. If the kind becomes known later (the thread creates its branch
     after starting), the thread moves **once**, only if it is still on its first teammate and the matching one is
     free. Otherwise it stays. Keeps "stable" while letting most threads land on the right person.
4. **Helpers unchanged.** A helper on the roster still reports as itself; the hand-off shows on the seated
   teammate (`helper` field).
5. **`kind` field (new, allow-listed).** The reporter reads the branch with `git symbolic-ref --short HEAD` in
   `cwd` (50 ms timeout, no shell), takes the text before the first `/`, and sends it only if it is in the fixed
   list. Project threads open one folder above the repo, so it also checks the single child repository there.
   Cloud threads in Claude projects are put on `claude/...` branches, so they usually send no kind and get the
   fixed order. A later option (owner's choice): a one-word "I'm doing spec work" command a thread runs, read
   from a per-session file.
6. **Global on computers.** `scripts/setup.sh` gains an asked-first step that links `team/agents/*.md` into
   `~/.claude/agents/` (skipping a file the owner already has with the same name); `office:disconnect-claude`
   removes only links that point into this repository. The reporter hooks are already user-level.
7. **Global in the cloud.** A cloud computer in another repository has no Parks & Recs code. The setup line
   downloads a single-file reporter bundle (built by the release workflow with esbuild, already a dev tool)
   plus the team definitions from the owner's relay (`GET /reporter/<version>`, read with the write key the
   Network secret already adds), checks its SHA-256 against the value pinned in the setup line, and installs the
   hooks in `~/.claude/settings.json` and the helpers in `~/.claude/agents/`. Any failure exits 0 and installs
   nothing. Updating means changing the version and hash in the setup line (the owner does it from the
   release notes).
   - Alternative: `git clone` Parks & Recs in every session. Rejected: threads in other projects have no access to
     that repository, and it costs an install of all packages every time.
   - Alternative: publish to npm. Rejected for now: a public package and a new account, for one user.
   - The parks-and-recs repo's own hooks see the user-level ones and stay quiet, as `cloud-hooks.ts` does today.

## Security

- Only one new word leaves a session (`kind`), from a fixed list; branch names, titles and text never do.
- The cloud download is pinned by hash and served by her own relay behind the key she already set; a changed
  file is refused, not run. Fails closed: no reporter, normal session.
- Linking helpers asks first, never overwrites her own files, and is fully undone by disconnect.
- Seating runs only in the office and changes nothing in any session.

## Risks / Trade-offs

- Extras need desks: the new-hires pod has 4 and each wing adds 8, so a very busy day opens a wing. Desks are
  freed when extras leave.
- Assigning by free desk can show a review thread on Leo. Accepted: the card shows the thread's title, and the
  kind table makes it right whenever a branch says the kind. Being honest beats one overloaded Sam.
- 30-minute quiet release: a thread paused longer may come back on a different teammate. Accepted and
  matches the Cloud crew rule.
- The relay serves one more small route; it stays read-only and keyed.
- Two changes to the same office state (this and `show-questions-in-needs-you`) are independent and can merge
  in either order.
