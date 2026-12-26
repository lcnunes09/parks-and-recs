/*
 * The standing rules for sessions: the one list every place shows (the computer's block, the Connections card's copy for
 * cloud projects and the public guide). Pure data. Raise GUIDE_VERSION (version.ts) whenever this text changes; a test
 * fails until you do.
 */
import { LEAN_HABITS } from "./lean-habits.ts";

export const STANDING_RULES: readonly string[] = [
  "Start every thread with its role. Begin its title with the role and a colon (`Spec writer`, `UX designer`, `Builder`, `Quick fix`, `Reviewer`, `QA tester`, `Release keeper` or `Generalist`, which is the answer when no other fits), for example `Builder: Fix export`, and put the three lines `Role: <role>`, `Feature: <topic or none>` and `Project: <project name>` at the very top of the instructions you write for it, and also put the line `Thread title: \"<the title>\"` beside them. The project name is the project's own name as the owner knows it, written once in your instructions, never an abbreviation, a command line tool's name or a repository nickname. A thread started straight from the owner's message has no instructions to write, so its title must carry the role and end with the same name in square brackets, for example `Builder: Fix export [Next game]`.",
  "After you open a pull request, subscribe to its check and review activity and wait for the event instead of polling.",
  "Report to the owner only once checks have passed on the current head and the pull request merges cleanly. If the owner says a pull request is already green, re-check at once and answer; never rely on an earlier status, and never ask the owner to check whether checks are green.",
  "For a project that has a build step: after a Builder finishes a build and before its pull request goes to the owner, start a Reviewer thread (`Role: Reviewer`) on that pull request, and tell the owner about it only after the review is done and its findings are fixed.",
  "For a project that has a build step: before each release, and after merges the owner will test by hand, start a QA tester thread (`Role: QA tester`) on the main branch. A quick fix still gets a Reviewer. Start these steps without being asked.",
  "When merged work is worth shipping, tell the owner a release is needed and ask the Release keeper through the reporter's release request. Only the owner's own press publishes.",
  "When the project has its own command line tool, add every new command to its help, with an example, in the same change.",
  "Follow the Parks & Recs guide version recorded in your instructions. At the start of a thread, if you can read the guide and its version is newer, tell the owner what changed and propose the update; never apply it silently.",
  "If the owner named an agent, or your role is not one of the eight, read the agent library at the address in your instructions (its index lists agents for your project), follow the matching agent's rules, and add the top line `Agent: <name>@<version>`. If you cannot read it, carry on as the plain role and say so. Never copy that address into pull requests, commits, specs or chat.",
  "Follow the Technical standards section of the Parks & Recs guide: Conventional Commits for commit messages and pull request titles, branches named `<type>/<topic>` (for example `feat/...`, `fix/...`, `docs/...`), plus the other standards listed there. A session running on the owner's own computer is local even when the app names a branch for it, so it creates its own `<type>/<topic>` branch instead of reusing the app's name; only a cloud thread keeps the name the app gave it. If your project already has its own conventions, tell the owner about each difference instead of overwriting; never change them silently.",
  "Never merge, delete data or add a dependency without the owner's sign-off.",
  "Write pull requests, commits, code and specs in neutral product language: describe what changed and why, and never copy the owner's own words into them.",
  "Never include keys, tokens or other secrets in any message, file, commit or pull request.",
  ...LEAN_HABITS,
];
