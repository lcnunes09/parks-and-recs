# Design: Any agent you create joins the office

## Context

The product goal is in `proposal.md`. This document is the only technical part: what exists, what a new agent must
carry, who adds it, and the order to build.

### What exists today (read from the repository, 2026-12-08)

| Piece | Today | Consequence for a new agent |
| --- | --- | --- |
| Team list | `team/roster.yaml`, parsed by `packages/core/src/team/roster.ts` once at start-up (`apps/server/src/office.ts` builds the team and `seatTeam` assigns desks then). | A new agent needs the file edited and the office restarted. |
| Agent fields | `id`, `kind`, `name`, `title`, `role`, `look`, `desk`, `definition`, `sign_off`, `model`, `shifts`, `area`. Look and desk come from fixed tables (`HAIR_STYLES`, `ACCESSORIES`, `DESK_ITEMS`). | Everything a hire needs already exists as a field; nothing new in the picture. |
| Scheduled agents | `kind: scheduled-task-group` with `shifts` (one per cloud task, matched by task name). Notes use source `scheduled_task` and types `scheduled_run_started/finished`. The code that sends them for Otto's tasks is **not in this repository**: it lives in those tasks' own instructions. | The standard report step must copy what those three tasks do (task 1.1 reads them first). |
| State | `derive-agent-states.ts` builds one state per **roster** agent. A note whose agent is unknown produces no teammate. | Strangers are silently dropped today (task 1.2 pins it with a test). |
| Reporter and hooks | `packages/hooks`: reads the roster file for `rosterIds`; a helper maps to a teammate only when its type is on the list. Cloud reporter is one bundled file installed by the one-line setup in a cloud environment (`cloud-setup-line.ts`). | A local hire is unknown to the hook until the hook can read hired names. |
| Roles | Eight fixed role tags and two first lines (`Role:`, `Feature:`) in `docs/thread-seating.md`; extras hired by the office when a role is busy (`max_extras`). | Hires must not enter this system (decision 5), or extras and tags would collide with it. |
| Models | `approve-model-changes`: team default, standing approvals, alerts, PreToolUse gate on helpers. | The model approval reuses it; the hire card is one more way to create a standing approval. |
| Relay | Cloudflare mailbox, 24 h notes, cloud key / computer key / read key, tiny persistent tables (`seed`). Hit the free 5 M rows-read/day limit on 2026-12-08 because writes scanned whole tables. | The hired list is a tiny keyed table and is read on change and at start-up, never per poll. |
| Cloud network secret | The write key is added by the environment's network secret when a request leaves; it is never in a line or a note. | A creator chat can introduce an agent without handling a key. |

## Goals / Non-Goals

- Goal: any agent created through Claude joins after one approval, on every computer, with no file edit or restart.
- Goal: say only what the office knows (see the table in the proposal).
- Non-goal: changing or stopping an agent's real task; reading the scheduler; hiring outside tools; adding work roles.

## Options for how a hire is added

| | A. Introduction + approval, kept by the office and relay (**recommended**) | B. Pull request to `roster.yaml` | C. Office notices strangers only |
| --- | --- | --- | --- |
| Who acts | The creating chat sends an introduction; you press Hire | The creating chat needs the repository, opens a PR; you merge, update, restart | Nobody; the office asks you |
| No manual setup per agent | Yes | No (merge + update + restart) | Mostly, but name, job and model are guessed or missing |
| Works without the repository | Yes | No | Yes |
| History in git | No (the office keeps it) | Yes | No |
| Same on all computers | Via relay | Via git pull and update on each | Via relay |
| Weakness | New server-side store and a dynamic team list | Fails the goal | The office can't know job, model or look; relies on notes already flowing |

**A is the base; C is built in as the safety net** (a creator that forgets the step still ends up asking you).
B stays possible later as "promote a hire into the roster file".

## Decisions

1. **One introduction, one shape.** Core gets `parseIntroduction` (Zod, `.strict()` then strip), alongside the event
   schema. Fields: `agentId` (`^[a-z0-9][a-z0-9-]{0,63}$`, same as the roster id), `name` (one line, 40),
   `title` (40), `role` (80), `runsOn` (`scheduled` | `cloud` | `local`), `model` (existing model-name pattern),
   `project` (the existing project-label rule) or `area`, `shifts[]` (for `scheduled`, at most 5: `name` 60,
   `task` 120, optional `model`), `signOff[]` (words from a fixed list of known action names; unknown ones are dropped),
   `scheduleWords` (one line, 60, shown only as "as described when hired"). Every string goes through the existing
   one-line, no-markup and `looksLikeSecret` checks. Nothing here is a free-text instruction or prompt.
2. **A separate route, not the activity feed.** `POST /hires` on the relay (cloud key or computer key allowed) stores a
   *pending* introduction. Activity notes keep their allow-list unchanged, so `EVENT_SOURCES` does not grow. Size cap
   about 2 KB; five pending at a time; at most 12 hired.
3. **Approval is a computer-key act.** `PUT /hires/:id` (hire, rename, change look, retire) accepts only the computer key
   (the same split `one-office` introduced). The cloud key can submit and report, nothing more. Fails closed: with
   no key, nothing is approved.
4. **A small hired table in the relay and in each office.** Relay table `hires(agent_id PRIMARY KEY, status, json, updated_seq)`
   with status `pending | hired | retired`. Reads use the primary key or the `updated_seq` index only (no scan; the
   Dec 8 rows-read lesson, `EXPLAIN QUERY PLAN` test as in the trim fix). Each office pulls it **at start-up and
   when a push line says the hires changed**, not on every poll, and keeps a copy in its own database so it works
   offline and with no relay (one computer, as today).
5. **The team becomes a list that can grow.** The roster port's `agents()` returns file agents plus hired agents
   (hired agents are mapped to the existing agent shape with kind `hired-agent` and `scheduled` true when they run on
   a schedule). Desks: the seat book already persists a desk per agent; a hire gets the next free desk on hire and
   keeps it; with none free the Hire button is disabled. This is the largest piece of work: the office currently builds
   team and desks once, so the server must rebuild them on a change (task 3.2). No look is invented: the same fixed
   tables, chosen by a hash of the agent id so two hires never match an existing look.
6. **Strangers.** A note whose `agentId` is neither on the roster, hired nor retired is stored in a bounded side list
   (24 h, by agent id) and raises one Needs-you item per id. It never reaches the team.
7. **Reporting for each place** (this is what the creator receives, in plain steps):
   - *Scheduled and cloud:* a closing report step in the task's instructions that sends `scheduled_run_started` at the
     start and `scheduled_run_finished` at the end through the relay using the environment's network secret. It needs
     `curl` only and no repository checkout. If the environment already has the cloud reporter line, the same notes
     work; if it has neither, the step's first call fails silently and the card keeps saying "never reported".
     Task 1.1 reads Otto's three tasks and copies their exact pattern before writing the standard step.
   - *Local:* the existing hooks name the agent when its helper type matches. The on-computer reporter learns hired
     ids by reading a small allow-list file that the office refreshes (ids only), so the reporter stays free of the
     network. Second phase (decision 3).
   - *Proof of reporting:* the introduction proves only that the creator reached the relay. It does not prove the
     agent's own environment can. So "New, has not reported yet" ends only with a real note.
8. **How a creator learns the step.** A Claude chat cannot be forced to follow it. The step is delivered as one
   saved skill in the owner's Claude account ("create an agent for the office"), which tells a creator to introduce
   every agent it makes, and a one-paragraph block that goes at the end of any agent's own instructions so it can
   introduce itself on its first run if the creator did not. The stranger path (decision 6) is the net behind both.
   She saves the skill from a review card; we do not write files into her account.
9. **Model.** The request reuses the model-rules policy: Sonnet 5.5 and Haiku need nothing, Opus or Fable create a
   standing approval on Hire, using the existing approvals table. The first notes are compared with the approved
   model by the existing alerts. The office cannot change a task's model (as before).
10. **Let go.** `status = retired` keeps the row and the notes. Notes from a retired id are dropped at the server
    door and counted once for the Control tower line. Hiring again flips it back with the old name and look.
    Deleting history needs its own sign-off and is not offered.
11. **Not role seats.** Hired agents are skipped by thread seating and by extras (`max_extras` unchanged), so work
    seating specs 243/255 are untouched. Their `kind` is read only by the hire code.

### How this follows SOLID

- **Single responsibility:** parsing an introduction (core), storing it (relay table), approving it (server), drawing
  it (web) are separate, each tested alone.
- **Open/closed:** a new kind of agent is a new row in a place table (`scheduled`, `cloud`, `local`), not a new code path;
  Codex or Muse could join later as more rows.
- **Dependency inversion:** the state engine only sees the roster port; it does not know whether an agent came from a
  file or from a hire.

## Security

- Any cloud session holds the write key, so any of them could send an introduction. That is why a hire is **never**
  automatic: a request only appears in Needs you, labelled with the creator's words, with a cap of five waiting.
- The cloud key cannot approve, rename, change look or retire. Only the computer key can.
- Every field is short, plain, one line, secret-scanned; no prompts, instructions, file names or commands travel.
- The model and permission words are claims. The card says so; nothing is enforced from them.
- Names and looks are checked against fixed tables (no markup into the page), as the roster does.
- Approval gates fail closed: no key, no relay, no answer means no hire.
- Relay load: tiny table, keyed reads, no per-poll read.

## Risks

- **Creators forget the step.** Mitigated by the stranger net, but a forgotten step means the card shows less (no job, model unknown).
- **Local hires need the on-computer reporter updated** on each computer (`parks-update`), so they are a second phase.
- **Dynamic team** touches start-up code in the office; test first against the existing seat-book and e2e suites.
- **Scheduled environment may have no network secret** for the relay: the card shows "never reported" and names the missing piece; no guessing.
- **Roster entry later promoted by PR** could duplicate an id: the roster file wins and the hire is closed with one log line.

## Open questions (for you, in the proposal's list)

Decisions 1 to 7 there. None blocks the spec; defaults are the recommendations.

## Migration

No data moves. The file roster is untouched; the hired list starts empty. Removing the feature means ignoring the list.
