# Design: Show which kind of tool an agent is using

## Context

The office already receives the tool's **name** with every "tool started" note (`tool` in the agent event,
validated as a short id). `packages/core/src/view/tool-words.ts` turns that name into words ("Searching the
code"). The 3D scene (`apps/web/src/scene/OfficeScene.tsx` → `Agent` → `Character`) draws the pose for the
agent's state from `office-model/poses.ts`, and passes `reducedMotion` down. Nothing about the reporter, the
event schema or the server changes.

## Decisions

1. **One table sorts tool names into kinds, in core.** New `packages/core/src/view/tool-effects.ts`:

   ```ts
   export type ToolEffect = "search" | "edit" | "run" | "none";
   export function toolEffect(tool: string | undefined): ToolEffect;
   ```

   An exact-name `ReadonlyMap` (Open/Closed: a new tool is one row, like `TOOL_PHRASES`):
   - `search`: `Grep`, `Glob`, `WebSearch`, `WebFetch`, `ToolSearch`
   - `edit`: `Edit`, `Write`, `NotebookEdit`, and Codex's `apply_patch`
   - `run`: `Bash`
   - everything else, including every `mcp__…` connector, unknown names and `undefined`: `none`

   Exact matches only, never "contains search": a name is a label, and guessing from parts of it would make the
   effect lie. Core, not web, so the same rule could later serve the dashboard or the Board, and it sits next to
   `toolWords` (Single Responsibility: one module per question about a tool name).

   Codex: its hooks send `Bash` for shell commands, `apply_patch` for edits and MCP names for connectors; its
   hosted web search does not run hooks at all (Codex hooks reference, checked 2026-12-07). So Remy gets `run`
   and `edit`, never `search`. Nothing Codex-specific is needed beyond the `apply_patch` row.

2. **The scene asks one function what to draw.** `apps/web/src/office-model/desk-effect.ts`:

   ```ts
   export type DeskEffect = ToolEffect | "glow";
   export function deskEffect(row: { state; tool? }, waitingForYou: boolean, atDesk: boolean): DeskEffect | "none";
   ```

   - `calling_tool` at the desk → `toolEffect(tool)`; walking to the desk → `none`
   - `replied` and still in For you (not marked "Got it", using the existing `forYou`/`seenKey`) → `glow`, even
     while office life has the agent at the café (found in the build: a replied agent is free, so it often leaves
     its desk; the glow stays under the empty chair so the desk still says "an answer waits")
   - anything else → `none`

   Pure and tested; the 3D code only maps the answer to meshes (Dependency Inversion: the scene depends on the
   small answer, not on the state rules).

3. **Effects are small, low-poly and cheap.** New `apps/web/src/scene/DeskEffects.tsx`, drawn inside the desk
   group of `Agent` so it follows the desk's rotation:
   - **Radar**: a small round radar screen beside the monitor (white disc, blue `#2f7de1` ring and a 0.7 rad
     wedge that turns at 1.2 rad/s), in a drei `Billboard` so it always faces the camera. Found in the build: lying
     flat on the desk, the person or a name tag hid it from most camera sides.
   - **Sparks**: five small yellow (`#ffc21a`) cubes rising from the keyboard past the screen and fading over a
     0.6 s loop, offset in phase, spread wide enough to show beside the person's head.
   - **Terminal**: the monitor face switches to `#1d2124` with three short green (`#3fd06a`) line boxes and a
     cursor box that blinks at 2 Hz. Desk.tsx gets a `screen` prop (`"normal" | "terminal"`) rather than the
     effect drawing over the monitor, so the monitor stays one component.
   - **Glow**: a `circleGeometry` disc under the chair, just above the rug, in teal `#0f8f87` (the Replied status colour), opacity
     0.35 breathing ±0.1 over 4 s. Smaller and softer than the orange Needs-you ring (0.75–0.92 radius, 0.45–0.85
     opacity), and never both at once (one state at a time).
   - All use `meshBasicMaterial`, no lights or shadows, no textures: about 10 meshes per working agent.

4. **Reduced motion is one pure function.** `effectMotionAt(effect, t, reducedMotion)` in `desk-effect.ts`
   returns the angle/offset/opacity for the frame; with `reducedMotion` it returns a fixed value (radar beam at
   a fixed angle, sparks at mid-rise, cursor on, glow at 0.35). Same pattern as `motionAt` in `poses.ts`, so the
   rule is unit-tested without WebGL.

5. **Decoration only.** Effect meshes are not clickable (`raycast` disabled) so they never steal a click from
   the person or desk, and have no text: the words stay in the bubble, Team list and card (`doingNow`).

6. **Prototype first.** The approved prototype gets version 6.6 with the same four effects on its sample
   agents (Leo on Bash → terminal, Iris on Write → sparks, a search tool → radar, Kenji "done" → glow), so the
   look is approved before the build. `docs/design/README.md` records version 6.6.

## Lightning on failure (not built, owner's choice)

Claude Code has a `PostToolUseFailure` hook ("after a tool call fails"); Codex has none (its `PostToolUse`
also fires after a failing command, without a success flag). Showing a flash would need a new event type
`tool_failed` in `EVENT_TYPES`, a row in `HOOK_TO_EVENT`, and the connect command adding one more hook. The
note would carry the tool name only, never the error text. That widens the reporter's allow-list, so it waits
for the owner's decision and its own proposal.

## Testing (test first)

- core `tool-effects.test.ts`: every row of the table, Codex `apply_patch` → edit, `mcp__github__search` → none,
  a made-up `SuperSearch` → none, `undefined` → none.
- web `desk-effect.test.ts`: state × tool × at-desk × seen combinations; reduced-motion values are constant over
  time; with motion they change.
- web scene test (existing jsdom pattern for components that do not need WebGL) or e2e: a Builder on `Bash`
  marks the desk `data-effect="run"` in the scene's test hooks; e2e `design.spec.ts` adds a close-up
  screenshot `tool-effects.png` with a searching, an editing, a running and a replied agent (using the existing
  OFFICE_LIFE_TIME/SEED pinning so agents are at their desks).

## Risks

- **Visual noise with many agents working.** Effects are small, slow and confined to the desk; the radar and
  sparks are the only moving parts. If it feels busy, the table can map more tools to `none` in one line.
- **Performance.** At most one effect per agent, a handful of unlit meshes; no measurable cost at 9–20 agents.
