# Design

Technical notes for the change. Product wording lives in the proposal and spec. Facts below were read from main at
feebef4; anything not read is marked "to verify".

## Where

- `apps/server/src/release/ask-checks.ts`: the refusal is `"this project is not connected"` from `connected(repo)`,
  which is only "is it on `ROSA_RELEASE_REPOS`".
- `apps/server/src/release/release-door.ts`: `inspect` returns `missing` from `missingStep(facts)` (`checks.ts`) once a
  project is on the list; off the list it returns the fixed string and reads nothing.
- `apps/server/src/release/rosa-setup.ts`: `rosaSettings` parses `ROSA_RELEASE_REPOS` once at start, which is why a
  restart is needed today.
- `apps/server/src/release/github-api.ts`: allow-list of GitHub calls (`/installation`, `/rulesets`, ...), JWT and
  installation-token minting. Rosa's App has Administration read-only; it must stay that way.
- `apps/web/src/office-model/connections-view.ts`, `connection-words.ts`: the Connections card rows.

## Approach

1. **One connection-state function, three pieces.** A pure `connectionPieces(listed, facts?)` returns
   `{ list, installed, rule }` each `ok | missing | unknown` plus the first missing piece. `missingStep` and the ask
   refusal both use it, so the card, the refusal text and the Connections line cannot drift apart. Off the list,
   `installed` and `rule` are `unknown` because the office holds no installation token for that project (it cannot
   ask GitHub about a repository the App is not known to be on). `GET /repos/{repo}/installation` with the App's
   token answers "installed or not" for any repository, so `installed` can in fact be read for an unlisted project
   (to verify with a real call); `rule` needs the installation token and is read only when installed.
2. **Refusal carries a code, not free text.** `AskOutcome` `refused` gets a `missing` code
   (`not-listed | not-installed | no-rule | rule-skippable`); the relay status maps the code to the plain sentence.
   Same pattern as `HeldReason`, so nothing a thread wrote can reach the screen.
3. **A "connect" card per project.** A new kind of entry in the existing release board (not a new surface), opened
   by a refusal, keyed by project, reused on repeat asks. Three rows, one link button (the App's page). No
   other button.
4. **Release list in the data folder, not the settings file.** Today the list is a line in the owner's settings
   file. The office keeps projects it added in its own small file next to its data and reads both (settings line plus
   added projects) at each check, so no restart is needed and the settings file, which holds secrets, is never
   rewritten. Alternative rejected: rewrite the settings line (needs a restart and edits a secret-bearing file).
5. **Detecting the install.** `GET /repos/{repo}/installation` with the App's own token answers installed or not for
   a named project (to verify with a real call; task 1.1). Only projects named in a request are read, so the card
   cannot be tricked into reading others. Two read-only paths may need adding to the call allow-list.
6. **Automatic steps, in order, only after the install is seen and a request names the project.** (a) add to the
   list; (b) create the rule; (c) re-read the rules through Rosa's read access to confirm. The install is the owner's
   consent. Each step is idempotent and logged in the release History.
7. **Rule through the owner's sign-in.** The server runs the owner's already-installed GitHub command-line tool with
   arguments from a fixed template (never from thread text): create a ruleset on the default branch, pull request
   required, `bypass_actors` empty, zero required approvals. The repository name is validated against the existing
   name pattern; no shell; output not stored. If `gh` is not signed in the card says so. Rosa's token is never used.
   An existing ruleset is never edited.
8. **Re-check and tell the asker.** A short timer re-reads a project with an open connect card. When all three are ok,
   the stored request is handed to the normal ask path again (same request id, no double) and the relay status becomes
   "accepted". Expired requests stay "expired".
9. **Connections line and refusal words** come from one pure `connectionPieces` function, so card, refusal and
   Connections line cannot drift apart. Refusals carry a code (like `HeldReason`), never free text.
10. **Releasing is unchanged**: only an office-window press publishes.

## Safety

- Rosa's App permissions unchanged; none of the new calls use her write permission.
- Rule creation uses a fixed template and a validated name; empty bypass list is part of the template and is
  asserted by a test. A project with an existing rule is never edited.
- Offered projects come only from the App's own installation list, so the card cannot be tricked into naming
  a project the App cannot see.
- No new dependency (the GitHub command-line tool is the owner's own, as today's copy-paste notes already use).

## Open questions for the owner

1. **Is installing the App enough consent** for the office to add the project to the list and create the main-line
   rule with no press? (Recommended, as asked. Side effect: no direct pushes to that main line afterwards.)
2. **Use her own GitHub sign-in on the computer for the rule** (never stored), or would she rather the card show the
   ready command? (Recommended: use it.)
3. **Where may the office remember added projects?** Its own data folder (recommended) or her settings file.
4. **A project with a different existing rule** (for example approvals required): leave it and say so (recommended)?
5. **Private projects on a free GitHub plan** may not allow rules. OK to say so on the card and stop?
6. **Creating the rule is hard to undo by the office** (she would delete it in GitHub). Fine, since the installation is her consent?

## Build notes

- The six open questions took their recommended answers: the install is the consent, the owner's own `gh` sign-in
  makes the rule, added projects live in the office's own file (`rosa-added-projects.json` beside the database), a
  different existing rule is left alone and named, a free-plan private project gets a plain reason, and the rule is
  undone by the owner in GitHub.
- Undo is a link, not a button (the approved drawing, section 35, choice 7): the office never deletes a rule, so
  nothing in the server calls a delete. The rule number the office made is kept only so it never makes a second one.
- `ROSA_RELEASE_REPOS` became optional, so a fresh install with only the App number and key file works.
- New status word `accepted` for the asker; the relay's list of words the office may write was extended.
- Three refusal codes were added to the list (`no-sign-in`, `plan-blocks-rule`, `other-rule`); the words for the
  card and the Connections line are in `apps/web/src/office-model/release-connect.ts`.
- Reads of the App's own page (`GET /app`) were added to the call allow-list for the install button; nothing that
  writes was added, and a test asserts rule creation and deletion are not on the list.
- Tasks 1.1 and 1.2 need Rosa's key and the owner's `gh` sign-in, which exist only on the owner's computer, so the
  calls follow GitHub's documented API and are covered by fake-fetch and fake-`gh` tests; the first real run is the
  check.

### Review notes

- The connect step runs only for a request from a thread the office knows (right project and role), and only one pass runs per project at a time, so two requests or a request and the timed re-check never make the rule twice.
- The branch-rules read counts as "no rules" when GitHub does not answer 200 for it (only the ruleset list read fails closed), and classic branch protection is not visible to it. An existing rule that the read cannot see is therefore not detected; the office then tries to make its own, which GitHub would refuse or add beside it. Left as is.
