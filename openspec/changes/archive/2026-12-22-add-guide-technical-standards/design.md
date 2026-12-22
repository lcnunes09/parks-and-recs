# Design

## Context

See proposal.md. The guide's rules live once in `packages/core/src/guide/rules.ts` (`STANDING_RULES`); the computer's
block, the Connections card's cloud text and the guide's copy block follow it, and a test keeps them equal. The guide's
version is `GUIDE_VERSION` in `version.ts` with a change list, and a test fails until the version is raised whenever the
rules change. The list is capped at 18 lines (`MAX_STANDING_RULES`) and holds 18 today. Detail belongs in the guide
page; the rules block only points to it.

The source of the format is the Conventional Commits 1.0.0 specification and this repository's own `CONTRIBUTING.md`
(sections 2 to 4), which the guide section summarises. The section does not copy CONTRIBUTING; it states the format a
project needs and links the guide's own sections for branches and pull requests.

## Decisions

1. **Detail in the guide, one line in the rules.** The rules list is read in every turn of every session, so it gets a
   single pointer line. The type list, examples and the differences procedure live in the guide's new section.
2. **Make room by joining two lines, not by raising the cap.** The two lines "If the owner says a pull request is
   already green, re-check at once and answer; never rely on an earlier status." and "Never ask the owner to check
   whether checks are green." become one: "If the owner says a pull request is already green, re-check at once and
   answer; never rely on an earlier status, and never ask the owner to check whether checks are green." The meaning is
   unchanged. _Alternative:_ raise the cap to 19. Rejected: the cap guards the per-turn cost and was set on purpose.
3. **Pointer wording (exact).** "Follow the Technical standards section of the Parks & Recs guide: Conventional Commits
   for commit messages and pull request titles, plus the other standards listed there. If your project already has
   its own conventions, tell the owner about each difference instead of overwriting; never change them silently."
4. **Reuse the adoption report for differences.** A project with its own conventions already goes through the four
   groups in "Already have instructions?". Differences from the technical standards are conflicts in that report and
   kept ones are recorded under "Differences kept on purpose". No new procedure. _Alternative:_ a separate technical
   report. Rejected: two reports for one decision.
5. **Types.** The standard Conventional Commits set (feat, fix, docs, refactor, perf, test, build, ci, chore). The
   repository's own extra branch type `spec` is a branch name, not a commit type, and stays in CONTRIBUTING.
6. **New commits only.** The standards apply from adoption onward. Rewriting history breaks links and other people's
   clones, so it is never part of adoption.
7. **No enforcement tool here.** A title check (for example a commit linter) adds a dependency and needs the owner's
   sign-off, so the guide only recommends it where a project has no convention.
8. **Starting set of other standards.** Branch names (already in "Starting a thread"), tests first (the process table
   and CONTRIBUTING), small pull requests and green checks before ready (the "Pull requests" section). The section links
   to them so the rules stay in one place each.
9. **Version.** `GUIDE_VERSION` goes from 2 to 3. The change-list entry says: the guide has a Technical standards
   section (Conventional Commits for commit messages and pull request titles, other standards in one line each, how
   to raise differences), and a project replaces its rules block once the owner agrees. The guide's header, copy block
   and changelog change with it.

10. **Also in the teammates' definitions, one line each.** Today a project reaches Parks & Recs in two ways. On the
    owner's computer, `office:connect-claude` links `team/agents/*.md` into `~/.claude/agents` (with her yes, never
    replacing a file she has), so any local project can hand work to Spec writer, Builder, Reviewer and the rest, and
    an office update carries edits through the links. A definition is only read when that helper is asked to work. The
    shared rules block is read in every session, local through the personal file and cloud through the project's own
    instructions. Cloud threads see neither the personal file nor the links. So: the rules line (decision 3) covers
    every session that can see it; the definitions cover the helpers when they are asked. Each of `spec-writer.md`,
    `builder.md`, `reviewer.md` and `release-keeper.md` gets one line: "Use the project's own commit and pull request
    title convention if it has one. If it has none, follow the Technical standards section of the Parks & Recs guide
    (Conventional Commits). Report each difference to the owner; never rewrite the project's way." The Reviewer's line
    adds: "Check that titles and commit messages follow the convention in force." The format and types stay in the
    guide only (decision 1), so the four lines never drift. `qa-tester` and `ux-designer` get no line: they do not
    write commit or title text of their own. _Alternative:_ put the whole format in each definition. Rejected: five
    copies to keep equal.

## Risks

- The joined green-checks line is read slightly differently by a session. Mitigated by keeping every clause.
- A cloud project never gets the definitions, so it depends on its pasted block. The guide's "Cloud projects" note
  already says so; this change repeats it in the section.
- A project sees "behind" on the version but never reads the guide. This is the existing guide-version rule; no new
  mechanism is added here.
