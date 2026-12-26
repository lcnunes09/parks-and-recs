# Design: projects fetch the rules by themselves

## Context (read from the repository and the investigation of 2026-12-26)

- The rules are one list, `STANDING_RULES` (`packages/core/src/guide/rules.ts`), 18 lines, guide version 8
  (`version.ts`). The Connections card copies it for each cloud project and appends an `Agent library:` line.
- The cloud setup line installs `~/.claude/parks-and-recs/reporter.mjs` after verifying an Ed25519 signed note against
  a public key pinned in the line (`stable-setup-line.ts`, `reporter-signing.ts`, `publish-signed.ts`).
  `PARKS_TRUST_KEY`, `PARKS_TRUST_RELAY` and `PARKS_TRUST_BUILD` are handed to the installer, so the reporter can
  already know the relay and the key.
- The relay already serves the shared library by an unguessable id (`/l/<id>/...`) and the reporter note at
  `/reporter/current`; writes need the computer key, reads the read key.
- A cloud thread loads the repository's `CLAUDE.md` into every thread. Nothing lets a thread edit its project's own
  instructions box.

## Decisions

1. **New reporter command `rules`** (`packages/hooks/src/rules-command.ts`, wired in the reporter's command table next
   to `release-request` and `status`). Pure steps, each tested alone: `fetchRules(relay)` -> `verifyRules(note, key)`
   -> `renderRules(verdict)`. The command never throws and always exits 0 (the existing "never gets in the way" rule).
2. **The signed document.** One JSON text signed whole, the same shape as the reporter note:
   `{ v: 1, n, guide, signedAt, rules: string[], library: string | null }` plus `signature` (base64 Ed25519 over the
   exact text sent). `n` rises by one on every change of text, so it is also the downgrade counter. The command
   verifies with the key it already holds (`PARKS_TRUST_KEY`); if the key is absent it prints the "not connected"
   sentence. Bounds: `rules` at most 24 lines of 1,200 characters (the longest real rule is 866), total under 8 KB, `library` a plain https address
   under 200 characters; anything else is a failed check.
3. **Relay routes.** `PUT /rules/current` (computer key) stores the document; `GET /rules/current` (read key) returns
   it. Same pattern, caps and self-count as `/reporter/current` and the library routes. The route is behind the read
   key, not public, because it carries the library address (sign-off point 2). Whether a cloud reporter can send the
   read key is **not yet verified**: task 1.1 settles it from a real cloud project before anything else is built, and
   the design changes to "public text, address by a second keyed call" if it cannot.
4. **Who signs and when.** `RulesPublisher` in the server builds the document from `STANDING_RULES`,
   `GUIDE_VERSION` and the library id, signs with the existing signing key, and publishes on start, on guide version
   change and from `parks-update` (the step that already publishes the reporter). It is the only writer, and it takes
   its text from no note, chat or thread (Open/Closed: a new rule is a change to the list, never to the publisher).
   Refusals reuse the secret detector and control-character stripping used for library rules.
5. **Replay and downgrade.** The command keeps the highest `n` it has read in a small file in the reporter's folder
   and refuses a lower one. On a throwaway cloud computer that file does not survive, so replay protection there is
   weaker. That is acceptable only with a floor: the reporter refuses a document whose guide version is below the
   guide version it was built with (the reporter refreshes itself from a signed note, so the floor rises with each
   release). Rules text only changes together with a guide version rise (a test enforces it), so a replayed document
   from before the floor is refused even on a fresh computer. Replays of rules at the current version carry the same
   text, so nothing is lost. The command also prints the version and the signing time so it is visible.
6. **The fixed line.** One paragraph, kept in the same source file as the rules (`BOOTSTRAP_LINE`): run the command at
   the start of every thread and follow its output; if missing or failing, follow this paragraph and say so once; then
   the six fixed rules (never merge; never delete data or add a dependency without sign-off; no secrets; neutral
   product language; approval gates fail closed; the library address is never copied anywhere). A test fails if the
   line holds an `https://`, a long base64 string or the word key followed by a value. The guide, the Connections
   copy and the public docs all render this one constant.
7. **Printed form.** The output starts with "Parks & Recs rules v9, signed <local time>" then the rules, then
   "Agent library: <address>" or "No agent library". The fixed line says the output is the owner's own rules and that
   a thread follows it only where it does not conflict with the fixed rules above it.
8. **Reporting the read.** The command remembers the guide version it read (`rules-version.json`, one whole number)
   and the cloud reporter adds `rulesVersion` to every note it sends afterwards, through the existing report path (no new
   event kind, no new route). It is an allow-listed soft fact: a whole number or dropped. The session keeps the newest
   value; the project's newest comes from its sessions; the Connections model compares it with `GUIDE_VERSION`. A
   thread's claim, not proof (spec wording).
9. **Connections rows.** A pure function `rulesStatus(read, current)` returns `current | behind(n) | unread`; the web
   model maps it to the words in the spec. The repository request is a text constant rendered by the same copy
   button as the rules copy. It names the section heading, the line, and the rules "add a section, never overwrite, report
   differences, never merge". Which project has a repository comes from the repository name the reporter already
   reports.
10. **Guide version 10** (9 was taken by the branch-naming rule, which merged first). `GUIDE_CHANGES` gains the entry; the 18-line test now applies to the fetched list; a new
    test proves the guide document, the Connections copy and the command output all render from the same constants.
11. **Placing the line, automatically.** The reporter's cloud `install` step (already run by the stable setup line)
    gains `placeLine()`: append `BOOTSTRAP_LINE` between two marker comments to the cloud computer's own
    `~/.claude/CLAUDE.md` if the markers are absent; idempotent, never rewrites other text, failure is non-fatal and
    reported as `line_not_placed`. **Not verified:** that a cloud session loads that file. Task 1.1 proves it with a
    real thread; if not, the fallback is the single manual paste named in the proposal, and `placeLine()` is dropped.
12. **Automatic repository pull request.** `rules` also checks the working repository's instructions file for the
    marker. If missing it prints one fixed instruction (after the rules) telling the thread to open the small
    pull request, with the exact section text from `BOOTSTRAP_LINE`. The thread owns the git work; the office
    never writes into a repository. The rules forbid merging, so the merge stays the owner's.
13. **Local computers.** `parks-update` and the setup command keep writing the full rules block into the personal
    instructions from the same list (sign-off point 1). No fetch is needed there.

## Check results (recorded by the Builder, 2026-12-26)

- **1.1 relay reach, from a cloud environment.** The signed reporter note route answers with no key. The cloud
  environment holds no read key: the network proxy adds only the cloud (write) key. Read-key routes (`/notes`,
  `/seed`, `/library`) answer 401 from there. So decision 3's "behind the read key" cannot work for a cloud reporter.
  Fallback taken: `GET /rules/current` accepts the cloud key as well as the read key (and the computer key). It is
  still behind a key, adds no new secret, and the library address is not public. `PUT` stays computer key only.
- **1.0 a cloud thread loads a placed `~/.claude/CLAUDE.md`.** Not verified: it needs a new thread in a throwaway
  cloud environment. Until it is, the pasted line stays the documented fallback and `placeLine()` is not promised.
- **Not built:** the relay self-count of rules reads. The relay has no self-count yet (relay usage watch is a
  separate change), so this waits for it.

## Real cloud check (2026-12-26, from a cloud thread in this project's own environment)

- **Proven.** The installed reporter's `rules` command read the signed rules from the live relay with the cloud key:
  it checked the signature, printed "rules v10", printed the fixed "adds to, never replaces" line first, exited 0,
  and wrote the highest number read (1) into its memory file. The relay's rules route answered 200 with the cloud key
  and no read key, as decision 3's fallback says.
- **Proven in a throwaway home folder.** Running the bundled reporter's `install` there placed the permanent line
  between the two markers, with the fixed rules and no address or key.
- **Not proven (task 1.0).** The real home folder of this cloud computer held no placed file: its setup ran an older
  installed reporter, and the session-start refresh only swaps the reporter, it does not place the line. Because the
  line was absent, and this session had already started, no thread here can show whether a cloud thread loads that
  file. It needs one new thread started after a fresh cloud setup run (the same environment, a new thread, asked to
  repeat the first fixed rule). Until then the pasted line stays the documented fallback.
- **Gap found.** A computer that already has a reporter never gets the line until its setup runs `install` again.
  Either the refresh should call the line placer too, or the release notes must say a new cloud setup run is needed.
- **Still open.** The relay self-count of rules reads (waits for the relay usage watch change), and the office
  display of which rules version each project read (tasks 4.2 report, 5.1, 5.2: the reporter does not yet send the
  version; the Connections words need the UX designer's drawing first).

## Review fixes (2026-12-26)

- The fetch never follows a redirect (`redirect: "error"`) and refuses an answer from another address.
- Every good answer starts with one fixed line: the fetched rules add to the fixed rules and never replace them.
- The publisher keeps the last number it published and never goes below it; an unreadable relay is reported as
  unreachable, never as "nothing published".

## Review fixes, second round (2026-12-26)

- An address that cannot be read is never read as "none": the publisher keeps the address already online (and a
  rules change still goes out carrying it). Only a first publish with an unreadable address goes out without one.
- The line placer checks both markers, in order. One marker alone, or two in the wrong order, is the owner's own
  editing: the file is left exactly as it is and the setup says the line could not be placed.
- **Older cloud reporters and the 1,200-character cap.** A reporter installed before this change caps a rule at 600
  characters, so it refuses a longer rule and falls back to the fixed rules (it fails closed). Today's longest rule is
  866 characters, so a cloud environment must pick up the new reporter (publish the reporter, then a new cloud setup
  run) before the rules are published with that rule. The release notes must say so, and a rule longer than 600
  characters must not be added until every environment has the new reporter.

## Alternatives considered

- **Public rules, no signature.** Simpler, but anyone able to change the relay or the route could change every
  project's rules. Rejected: signing reuses a key and code that already exist.
- **Rules in a repository file per project.** Safe, but every rules change would need a pull request in every
  repository. Kept only for the one-time line, where the owner's merge is wanted.
- **Push into the thread.** Impossible on the platform; the thread must choose to run the command.

## How this follows SOLID

`fetchRules`, `verifyRules`, `renderRules`, `RulesPublisher` and `rulesStatus` each do one job and can be tested
without the others. The reporter depends on a small `RulesSource` interface, so a fake relay serves the tests
(Dependency Inversion). Adding a rule changes only the list.

## Security

- **Forged rules** cannot be printed: signature checked first, fixed sentence otherwise, no partial text.
- **Injection.** The text is written only from the office's own list and the owner's library address, never from
  input, and size and character limits apply. Because a model can still be talked out of following output, the
  never-merge, no-secrets and approval rules live in the pasted line, not only here.
- **The library address** is a capability. It is never in the line, the public guide or a pull request, only in the
  checked output behind the reporter's access. Existing rotation still works; rotating needs no re-pasting.
- **Privacy.** The only things sent are project name and a whole number. No rule text, prompt or file is sent.
- **No new secret** is stored or printed; the command uses the key material the reporter already holds.
- **A refused repository** is never widened: the request tells the thread to add a section only and never to merge.

## Risks and what is not verified

- Not verified: a cloud thread in another project reaching the relay's read routes (task 1.1).
- Not verified: environments with no setup line have no reporter; they stay on the pasted block.
- A thread can still skip the command. The row for such a project reads "Not read yet", which is how the owner finds out.
