# Design: the approved look of the office

The owner approves how the office looks through a **prototype** made by the UX designer from the
owner's references. The built office must match it. Anything that differs on purpose is listed below,
so a difference is always a decision and never an accident.

## The approved prototype

- **Version 6**, 2026-12-05: <https://claude.ai/artifact/XzR2Ue1ipkGVCMiBd5E2aq>. Adds what was built
  since version 5: agents' personal names with the job in small grey print (Team list, Board, Control
  tower, card), **For you** under Needs you, Needs you in plain words ("wants to run a command", answer in
  Claude Code), the **Cloud crew** patio in front of the office with the "In the cloud" chip, where each
  agent runs (a small sign on the name tag), desk lights, a padlock at a gate, a dotted hand-off line, **How
  it runs** on the card and the **Control tower** tab ("Tower" on a phone).
  Later the same day (show-version): the side panel's title reads "Parks & Recs | v0.7.0", the release
  in the same small grey print as an agent's job.
  Version 10 (one-office): "Runs on" names the computer, such as Home-PC or Laptop, on the card, the badge and
  the Control tower.
  Version 6.4 (approve-model-changes): the house rule line atop Team and the Control tower (both removed in 6.8), a model chip
  on every Team row, the Board, the Control tower and Tokens (red "Not approved: Fable 5.2" when you did
  not approve it), the card's Model line with where it came from and one line per shift, the Control
  tower's alert banner and "Your model approvals" list with Remove, and in Needs you the model question
  (Approve once, Always for Iris, Deny) and the alert (Approve, Keep the rule). Built as drawn, except: the
  card keeps its "Started on" line at the top as well, and the Tokens tab's model column is its own small
  "Models" table under the budgets, so it also shows while the fun budget is off.
  Version 6.8 (2026-12-07, owner's request): the house rule line is gone from the top of Team and of the
  Control tower, where it was not needed. The model chips, alerts and approvals still show the rule.
  Version 7.2 (show-me-opens-pr-or-thread, 2026-12-07): "Show me" on a For you or Needs you entry opens the pull
  request, else the thread, in a new tab. The separate "Open the thread" link is gone from those entries (the card
  keeps its own). With both known, a small "Thread" link sits beside "Show me"; with neither, a quiet "No link
  yet" and "Show me" still brings up the teammate. Picture: [`show-me/for-you-show-me.png`](show-me/for-you-show-me.png).
  Version 7 (2026-12-07, polish-office-ux, proposed): Team gets more of the column than Chat, one help line under
  Needs you, readable orange, Board and Tokens say "nothing reported" once, speech bubbles only for the picked
  agent, and a phone layout with the column folded, five tabs on one line and Board as cards. The "before"
  screenshots are in `ux-review-2026-12-07/`.
  Version 6.7 (show-work-tokens, proposed 2026-12-07, approved with that change's pull request): a grey token
  pill on each name tag ("◈ 1.2M", hidden at 0), "1.2M today" at the right of each Team row, a Tokens section on
  the card (today, this week, one line per model with its chip, what the number is made of, the fun wallet on its
  own line), and on the Tokens tab a Work tokens section first (5-hour and weekly plan meters, "unknown" without a
  reading, one row per agent and a total) with the fun budget under its own heading; the Control tower says
  "Plan meter: on (status line)". Pictures: [`tokens-work.png`](prototype-v6/tokens-work.png),
  [`card-tokens.png`](prototype-v6/card-tokens.png).
  Version 6.6 (show-tool-effects, 2026-12-07): a small effect at the desk for the kind of tool an agent uses,
  from the tool's name only: a blue radar while it searches, yellow sparks while it edits, a dark terminal with a
  blinking cursor while it runs a command, and a quiet teal glow under the chair while its answer waits for you
  (until "Got it"). Remy (Codex) shows the terminal and the sparks. With reduced motion every effect is still.
  Built as drawn, except: the radar is a small round screen beside the monitor that always faces you (lying flat,
  the person or a name tag hid it), and the sparks rise higher and wider so they show beside the person. The
  design check adds `desktop-tool-effects.png` and a close-up of each effect from each side it is visible from
  (`tool-effect-<effect>-<side>.png`).
  Version 6.10 (show-thread-usage, 2026-12-07): on the Tokens tab, under the Work tokens table, **Threads using
  the most**: the app's panel rebuilt from the office's own counts. A This week / Today switch, one row per thread
  (the agent's portrait, the thread's title, the agent's name in small grey print, "1.1B · 77%" and a thin share
  bar), the six biggest with "Show all N" for the rest, and a clicked row opens that agent's card. A thread with
  no title reads "Untitled session". Picture: [`tokens-threads.png`](prototype-v6/tokens-threads.png). The plan meters now say where their number came
  from ("From your terminal, as of 3:10 PM · resets 6:00 PM"), say "Open a terminal session to read your plan limits" on
  a cloud-only day, and have a third card, "Plan: Weekly · Fable", that reads "Not reported by Claude Code yet"
  until Claude Code reports that limit ([`tokens-plan-meters.png`](prototype-v6/tokens-plan-meters.png)). These sections are drawn by the UX designer in the built page first; the prototype artifact itself is not edited by this change
  (other changes are editing it), so it does not show the section yet.
  Version 6.12 (approve-model-changes, task 7.11, 2026-12-20): the model note shrinks to a small warning. A model that
  is not your default shows in the **Models** group above the projects (slate, never red, not in Needs you or its
  number, lantern, N key or tab title). Each warning names the thread, then the teammate, then the project and links,
  then one line ("Using Opus 5.5, not your default Sonnet 5.5", or "Set to ..." for a shift or the roster) and one
  **Dismiss** button. Dismiss hides that thread on that model, is remembered on this computer, and records and
  changes nothing. Dismiss and "Show N more" are quiet outlined pills (no fill, thin line, 12px, 28px tall, 44px tap
  area on a phone), drawn at https://claude.ai/artifact/XPTxNSHy2jVgtBBpqbUUUD. There are no allow buttons, no plan-limit line, no help text and no Copy. The row chip still
  reads "Opus 5.5 · not approved". The design check is `e2e/model-notes-design.spec.ts`; pictures are in
  [`model-notes/`](model-notes/) (`before-*` is the earlier, larger note; the others are the new warning; `*-links` shows the row with a project chip, pull request badge and thread link at phone width, before and after).
- Version 5, 2026-12-04: the compact left column with slim scrollbars, always in the lakeside park.
- Reference screenshots (sample data), in [`prototype-v6/`](prototype-v6/):

| View           | File                                                  |
| -------------- | ----------------------------------------------------- |
| Office, laptop | [`desktop.png`](prototype-v6/desktop.png)             |
| Office, phone  | [`phone.png`](prototype-v6/phone.png)                 |
| Agent card     | [`agent-card.png`](prototype-v6/agent-card.png)       |
| Board          | [`board.png`](prototype-v6/board.png)                 |
| Projects       | [`projects.png`](prototype-v6/projects.png)           |
| Control tower  | [`control-tower.png`](prototype-v6/control-tower.png) |

## Rosa's release screens (rosa-releases-any-project, 2026-12-08, proposed)

Prototype: <https://claude.ai/artifact/W5ru42w9CrcHK7FDbsdTzw> (also linked from the Threads panel page, section 5).
It draws the **Release card** (ready, editing, stopped because main is red, stopped because GitHub did not answer,
not connected, waiting for your computer, main moved, done, asked in a thread), **Rosa's release board** at her desk
(five states, held notes, history) and a **Releases** table in the Control tower. Built screens must match it.
Pictures: [`card-ready.png`](rosa-release/card-ready.png), [`card-editing.png`](rosa-release/card-editing.png),
[`card-stopbad.png`](rosa-release/card-stopbad.png), [`card-noconn.png`](rosa-release/card-noconn.png),
[`board-wait.png`](rosa-release/board-wait.png), [`tower-fix.png`](rosa-release/tower-fix.png).

The **done card** also shows the quiet install-file status (release-install-status, built from section 16 of the
Team Area Threads page): [`card-done-building.png`](rosa-release/card-done-building.png) (light, desktop),
[`card-done-ready.png`](rosa-release/card-done-ready.png) (ready, soft green),
[`card-done-missing.png`](rosa-release/card-done-missing.png) (did not appear, dark),
[`card-done-installed-phone.png`](rosa-release/card-done-installed-phone.png) (installed, phone).

## Temporary teammates (extras)

Interactive prototype (temporary-teammates, 2026-12-08, awaiting the owner's approval):
<https://claude.ai/artifact/ByD8eKAmYRgRpdEouD8n6s>. It draws the arrival and leaving walks (2.4 seconds), the single
"Joined for" line on the card, quiet join, stay and leave lines in Chat, the per-role queue summary on the Board, and
the badge and Control tower note after a 3-minute wait, on desktop and phone, with reduced motion, a long title and no
title. Pictures are in [`temporary-teammates/`](temporary-teammates/). The prototype is a separate page, so the
v6 artifact is not edited.

## The bigger office (bigger-office, 2026-12-08, proposed)

Interactive 3D prototype: <https://claude.ai/artifact/XDbeNwgAsyqV3eDvACB5wc>. It draws the hires wing (rows of four, up
to 12), the extras area with one pod per role in the role's colour, six standing desks along the front glass wall,
the three tag levels (full, name only, rings with a crowd chip for each role in each place), floor signs for room
names, **Fit all** (button and the key F), the first-build glide, the small map, the phone tap row (Home, Hires,
Extras, Park, Fit all), the "+N waiting" chip and the calm seats line in the Control tower. A switch shows both
extras limits (4 in total, 4 per role) and another views the office as a laptop or a phone. The look is version 6:
the same colours, dark name pills and orange "Needs your OK" bubble.

Built screens must match it. Checked here by the UX designer:

- **Direction.** East of the home office, away from the lake (west) and the road (south), the way the old wings
  already grew. No mirror needed. Walls on the camera side are glass so nothing hides behind them.
- **Free pod places** show as faint squares on the pod's rug; desks only stand where someone sits (the spec's "desk
  by desk"). The first sketch drew all four desks faded; the 3D drawing follows the spec.
- **Phone Fit all** turns the camera a quarter turn so the long office runs down the screen.
- **With 4 extras in total** the office has 30 seats and never passes 24 taken, so up to four pods can stand almost
  empty and the calm line cannot show. With 4 per role there are 50 seats and the line shows from 45.
- The prototype uses plain meshes: its draw-call count is **not** the performance check. The build's 50-person
  check (task 5.1) is.

| View                                           | File                                                                             |
| ---------------------------------------------- | -------------------------------------------------------------------------------- |
| Today: home office, standing desks, door sign  | [`laptop-today.png`](bigger-office/laptop-today.png)                             |
| Door with the "New wing" sign                  | [`laptop-east-door.png`](bigger-office/laptop-east-door.png)                     |
| First hire: the camera has glided to the wing  | [`laptop-first-hire-glide.png`](bigger-office/laptop-first-hire-glide.png)       |
| A busy day, home and wing, name only           | [`laptop-busy-name-only.png`](bigger-office/laptop-busy-name-only.png)           |
| A busy day, Fit all, rings and chips           | [`laptop-busy-fit-all.png`](bigger-office/laptop-busy-fit-all.png)               |
| Full, 4 per role, one person picked            | [`laptop-full-rings-picked.png`](bigger-office/laptop-full-rings-picked.png)     |
| Full, 4 in total: four mostly empty pods       | [`laptop-full-four-in-total.png`](bigger-office/laptop-full-four-in-total.png)   |
| Packed: standing desks, "+2 waiting" chip      | [`laptop-packed-waiting-chip.png`](bigger-office/laptop-packed-waiting-chip.png) |
| Extras area close up                           | [`laptop-extras-zoom.png`](bigger-office/laptop-extras-zoom.png)                 |
| Control tower with the calm seats line         | [`laptop-tower-calm-line.png`](bigger-office/laptop-tower-calm-line.png)         |
| Phone: today, tap row without Hires and Extras | [`phone-today.png`](bigger-office/phone-today.png)                               |
| Phone: Hires tapped                            | [`phone-hires.png`](bigger-office/phone-hires.png)                               |
| Phone: Fit all, turned to run down the screen  | [`phone-fit-all.png`](bigger-office/phone-fit-all.png)                           |
| Phone: Needs you opened                        | [`phone-needs-open.png`](bigger-office/phone-needs-open.png)                     |

## The office's icon

The browser tab, bookmarks and phone home screen show the office's own icon (add-office-icon, 2026-12-07): a
cream office building with a red roof and lit windows, a low-poly tree and grass, on the office's green, in the
3D office's own colours. The one drawing is [`apps/web/public/favicon.svg`](../../apps/web/public/favicon.svg);
every PNG and the `.ico` are made from it with `npm run icons -w @parks-and-recs/web`, so they never drift
apart. The design check photographs it in a mock tab bar (`icon-tab.png`).

![The icon in a dark and a light tab, and at bookmark and home-screen sizes](icon/icon-tab.png)

## The louder "needs you" alert

When an agent waits for your OK (needs-you-alert, 2026-12-07), four calm cues join the Needs you tray, each with
its own switch under **Needs you alerts** on your card (kept by the office, so every screen follows it):

- **Lantern over the desk:** a warm lantern with a soft beam onto the desk and a raised-hand sign (✋ on a cream
  disc), glowing slowly; steady with reduced motion.
- **Pixel comes to tell you:** Pixel the dog sits beside the desk that has waited longest (asleep there with
  reduced motion). Mochi the cat carries on.
- **N jumps to the next:** opens the next waiting agent's card; Needs you says "Press N to jump to the next one."
- **Count in the tab:** "(2) Parks & Recs office" and an amber badge with a dark ring and the number on the icon
  ("9+" above nine). Numbers only, never names.

These are additions to prototype v6, built as designed in the change; the design check photographs them:

| View                                | File                                                                         |
| ----------------------------------- | ---------------------------------------------------------------------------- |
| Lantern and Pixel at a waiting desk | [`desktop-needs-you-alert.png`](needs-you-alert/desktop-needs-you-alert.png) |
| The tab with its count              | [`needs-you-tab.png`](needs-you-alert/needs-you-tab.png)                     |
| The switches on your card           | [`desktop-alert-switches.png`](needs-you-alert/desktop-alert-switches.png)   |

## Relay health (watch-relay-usage, 2026-12-08, proposed)

Section 10 of the Team Area Threads prototype (<https://claude.ai/artifact/9xBCATRzpVSJwciAU7b7QD>) draws the pill on
the Cloud crew, the Relay health card in the Control tower and the one orange item in the Threads panel. Notes and
a check render: [`relay-health/`](relay-health/README.md).

## How a screen change is checked (the design check)

1. Every pull request runs the browser tests, which also take the same five screenshots of a real
   office: office, agent card, Board and Projects on a laptop, and the office on a phone
   (`apps/web/e2e/design.spec.ts`).
2. CI attaches them to the run as **design-shots-group-1** to **design-shots-group-7** (the browser test runs in seven groups at once, and the pictures land in whichever group holds `design.spec.ts` and the other design-check files; open the run's Summary page, then Artifacts).
3. Before the pull request is marked ready, the UX designer puts them next to the files above and
   names every difference in the pull request. The template has a checkbox for this.
4. To take them on your own computer: `npm run build`, then `npm run e2e -w @parks-and-recs/web`;
   they land in `apps/web/design-shots/`.

Screenshots are compared by eye, not pixel by pixel: the prototype uses sample data and a different
3D library version, so an automatic comparison would fail on every run and teach people to ignore it.

## Differences on purpose

| In the prototype                                         | In the office today                            | Why                                                                                                                 |
| -------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Chat, Tokens tab, token columns, Hire an agent           | Not yet                                        | Each comes with its own approved change ("office life", chat, tokens, answering from the office, hiring)            |
| Status shown only as a coloured dot                      | Dot plus the status word                       | Colour must never be the only signal (accessibility)                                                                |
| Title "Office"                                           | "Parks & Recs"                                 | The window's name                                                                                                   |
| Warm beige page background                               | Soft green                                     | Matches the lot; to review with the UX designer                                                                     |
| Avatars show the first letter                            | A face portrait drawn from the agent's 3D look | The owner asked for pictures (2026-12-04); the prototype will follow                                                |
| No card for you                                          | Your row opens a "You" card with "Your look"   | Office life spec: choose your look (hair, skin, shirt, accessory); the prototype will follow                        |
| Agents always at their desks                             | Free agents walk to spots; pets; Walk to       | Office life spec (PR 48); the design check fixes the office's day (`OFFICE_LIFE_SEED`, 10:00) so screenshots repeat |
| Sample data buttons (Pause, Simulate a restart)          | None                                           | The office shows real activity                                                                                      |
| Thin 1-pixel hand-off line                               | A thicker dashed line                          | The prototype's 3D library can only draw thin lines; the office's thicker line is easier to see                     |
| Name tags show a small text sign for where an agent runs | Drawn icons                                    | The prototype uses plain characters; the office draws proper icons                                                  |
