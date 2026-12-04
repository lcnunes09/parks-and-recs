# Design: the approved look of the office

The owner approves how the office looks through a **prototype** made by the UX designer from the
owner's references. The built office must match it. Anything that differs on purpose is listed below,
so a difference is always a decision and never an accident.

## The approved prototype

- **Version 5**, 2026-12-04: <https://claude.ai/artifact/XzR2Ue1ipkGVCMiBd5E2aq>. Needs you, the team
  and (later) chat sit together in one column on the left, and each part folds away, so the office
  stays clear (version 4). Version 5 makes the column compact, with smaller type and slim rounded
  scrollbars, and drops the Outside picker: the office always sits in the lakeside park.
- Reference screenshots (sample data), in [`prototype-v5/`](prototype-v5/):

| View           | File                                        |
| -------------- | ------------------------------------------- |
| Office, laptop | [`desktop.png`](prototype-v5/desktop.png)   |
| Office, phone  | [`phone.png`](prototype-v5/phone.png)       |
| Board          | [`board.png`](prototype-v5/board.png)       |
| Projects       | [`projects.png`](prototype-v5/projects.png) |

## How a screen change is checked (the design check)

1. Every pull request runs the browser tests, which also take the same five screenshots of a real
   office: office, agent card, Board and Projects on a laptop, and the office on a phone
   (`apps/web/e2e/design.spec.ts`).
2. CI attaches them to the run as **design-shots** (open the run's Summary page, then Artifacts).
3. Before the pull request is marked ready, the UX designer puts them next to the files above and
   names every difference in the pull request. The template has a checkbox for this.
4. To take them on your own computer: `npm run build`, then `npm run e2e -w @parks-and-recs/web`;
   they land in `apps/web/design-shots/`.

Screenshots are compared by eye, not pixel by pixel: the prototype uses sample data and a different
3D library version, so an automatic comparison would fail on every run and teach people to ignore it.

## Differences on purpose

| In the prototype                                                                        | In the office today                            | Why                                                                                                      |
| --------------------------------------------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Approve, Deny, Chat, Tokens tab, token columns, need bars, walking, pets, Hire an agent | Not yet                                        | Each comes with its own approved change ("office life", chat, tokens, answering from the office, hiring) |
| Status shown only as a coloured dot                                                     | Dot plus the status word                       | Colour must never be the only signal (accessibility)                                                     |
| Title "Office"                                                                          | "Parks & Recs"                                 | The window's name                                                                                        |
| Warm beige page background                                                              | Soft green                                     | Matches the lot; to review with the UX designer                                                          |
| Avatars show the first letter                                                           | A face portrait drawn from the agent's 3D look | The owner asked for pictures (2026-12-04); the prototype will follow                                     |
| No card for you                                                                         | Your row opens a "You" card with "Your look"   | Office life spec: choose your look (hair, skin, shirt, accessory); the prototype will follow             |
| Agents always at their desks                                                            | Free agents walk to spots; pets; Walk to       | Office life spec (PR 48); the design check fixes `?life-seed=1` so screenshots repeat                    |
| Sample data buttons (Pause, Simulate a restart)                                         | None                                           | The office shows real activity                                                                           |
