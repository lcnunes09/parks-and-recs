# Release board clean-up: design check of the build

Pictures of the built board and card (light and dark, desktop and phone), compared with section 26 of the Team Area
Threads page (`docs/design/release-board-cleanup/`).

| Picture                                   | What it shows                                                                |
| ----------------------------------------- | ---------------------------------------------------------------------------- |
| `release-board-calm-*`                    | Nothing waiting: Now, Latest release and History only                        |
| `release-board-one-held-and-request-*`    | One held version plus a request from an unknown thread                       |
| `release-board-three-held-two-projects-*` | Three held across two projects, each with its own Latest release block       |
| `release-card-settled-*`                  | The Release card of a version that is already out (closes after ten seconds) |

## Deliberate differences from the drawing

- **One install line, not one per computer.** The office only knows the install state of the computer it runs on, so
  each Latest release block shows that one line (named by the computer's own name). Lines for other computers need the
  office to hear from them, which is a separate change.
- **History keeps its quiet request lines** ("Request expired", "Request dismissed") beside the three releases.
- The drawing's older-history button reads **Show older (N)** where N counts releases before the latest that are
  not shown yet.

Made by `apps/web/e2e/release-board-cleanup-design.spec.ts`.
