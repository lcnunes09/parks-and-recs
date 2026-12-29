# Contributing to Parks & Recs

These are the working rules for everyone who changes this repository, people and agents alike. They exist so
the owner can trust a pull request without reading every line: each PR is small, explains itself, shows its
evidence and says how risky it is.

`CLAUDE.md` holds the short version for agents; this file explains the why.

## 1. The flow of a change

```
idea ──▶ spec PR (OpenSpec proposal) ──owner approves + merges──▶ code PR(s) ──owner merges──▶ archive PR
```

1. **Spec first.** Any behaviour change starts as an OpenSpec change (`/openspec-propose`) in its own PR.
   No code is written until the owner merges it. Tooling-only changes still get a proposal, with
   `skip_specs: true`.
2. **Code second, test first.** Each task in `tasks.md` is done red → green → refactor: write the failing
   test, make it pass with the simplest code, then clean up. A code PR links the change it implements.
3. **Archive last.** After the code merges, the Release keeper archives the change so `openspec/specs/`
   describes the system as it is.

**Who each part is written for.** An OpenSpec change has four parts, and only one is technical:

| Part          | Answers                                                | Written in                                                                                                                                             |
| ------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `proposal.md` | Why are we doing this, and what changes for the owner? | Product language, like a product brief                                                                                                                 |
| `specs/`      | What must the office do?                               | Product language: what the owner sees and does, as WHEN/THEN scenarios ("WHEN the Builder asks for approval THEN the office shows it waiting for you") |
| `design.md`   | How will we build it?                                  | Technical: schemas, field names, libraries, code structure, trade-offs                                                                                 |
| `tasks.md`    | In what order, test-first?                             | Short technical steps                                                                                                                                  |

Proposals and specs never name code, fields, libraries or file paths; that detail moves to `design.md`. Every
scenario must still be precise enough to become an automated test.

_Why:_ the spec is the cheap place to change your mind. Fixing a requirement in a paragraph costs minutes;
fixing it in shipped code costs hours.

## 2. Branches

Name every branch `<type>/<short-kebab-topic>`, using the same types as commit messages:

| Type       | Use it for                             | Example                      |
| ---------- | -------------------------------------- | ---------------------------- |
| `spec`     | An OpenSpec proposal (no code)         | `spec/add-ci-cd-pipeline`    |
| `feat`     | New behaviour from an approved change  | `feat/agent-state-events`    |
| `fix`      | A bug fix (starts with a failing test) | `fix/late-event-rewind`      |
| `docs`     | Documentation only                     | `docs/development-practices` |
| `ci`       | Pipelines and automation               | `ci/security-scans`          |
| `chore`    | Maintenance, dependency bumps          | `chore/bump-zod`             |
| `refactor` | Restructure with no behaviour change   | `refactor/state-table`       |

- Branch from the latest `main` and rebase on it before pushing. History stays linear; no merge commits on
  feature branches.
- Nobody commits to `main` directly. `main` changes only through a merged pull request.

## 3. Commits: Conventional Commits

```
<type>(<optional scope>): <what changed, in the imperative, under 72 characters>

<optional body: why this change, not how>
```

Examples: `feat(core): parse and validate agent events`, `fix(state): ignore late events`,
`docs: add contributing guide`.

- One logical change per commit, and each commit leaves tests passing.
- `feat` and `fix` drive the version number and changelog automatically (see the CI/CD change), so the type
  matters.
- Breaking changes add `!` after the type (`feat(core)!: ...`) and explain the break in the body.

_Why:_ readable history, automatic changelogs and safe reverts of one idea at a time.

## 4. Pull requests

**Small and focused.** One OpenSpec change, or one group of its tasks, per PR. Aim for a diff a person can
review in about 15 minutes (roughly under 400 changed lines, not counting lockfiles). Split anything bigger.

**Title** follows the commit format: `feat(core): parse and validate agent events`.

**Body** uses the template in `.github/pull_request_template.md`:

1. **Summary**: the smallest picture that makes the change clear (a table, file tree, flow or diagram), one or
   two sentences of _why_, and a link to the OpenSpec change.
2. **Evidence**: the exact commands run and their results; for UI, a screenshot or short recording. Every
   claim is one you checked.
3. **Risk and rollback**: `Door: one-way | two-way` (two-way means a plain revert fully undoes it) and
   `Blast radius: none | module | service | data | users`. A one-way door names the reason and gets a second
   review.
4. **Checklist**: the quality bar below.

**Ready means green.** Open as a draft while work is in progress. Mark it ready only when every check passes.

**Who merges.** Agents never merge. The owner reviews and merges. A proposal PR is approved by merging it.

## 5. The quality bar (every PR)

- Linked OpenSpec change, and the code matches its specs and tasks.
- Tests written first; every spec scenario has at least one test; `npm test` passes.
- `npm run typecheck` and `npm run spec:validate` pass.
- Security: no secrets in code or history; untrusted input is validated at the edge; nothing sensitive is
  logged or stored (see `SECURITY.md`).
- New dependencies are named in the PR and approved by the owner; versions are pinned and the lockfile is
  committed.
- One npm version everywhere: npm 12 (exactly the `packageManager` version in `package.json` in CI).
  Different npm versions write `package-lock.json` differently, which makes `git pull` fail on a
  "changed" lockfile. `.npmrc` turns on `engine-strict`, so an older npm stops with a clear message.
  Use `npm ci` to install; only run `npm install` when you are adding or upgrading a dependency.
- Install scripts are decided on purpose. npm 12 blocks a dependency's install script unless
  `allowScripts` in `package.json` allows it. Today all four are `false`: `better-sqlite3` ships ready-made
  binaries, so it needs no compiling, and `lefthook`'s script repeats our own `prepare` step. `esbuild`
  (used by Vite and wrangler) and `workerd` (used by wrangler) get their ready-made binaries from separate
  platform packages, so their scripts only double-check what is already there. A new
  dependency with an install script gets an entry here, with the reason in its PR.
- Code is easy to read: small functions with one job (SOLID), no duplication, names that explain intent.
- Docs updated where behaviour or setup changed.
- Screen changes match the approved prototype: compare CI's "design-shots" with `docs/design/` and name
  any difference in the PR (see `docs/design/README.md`).

## 6. Protecting `main`

`main` should only change through a pull request whose checks all passed. That way a mistake (yours or an
agent's) can't reach the version you install, and nobody can rewrite its history. You turn this on once, in
GitHub. Agents can't do it for you: their access can't change repository settings, on purpose.

1. Open the repository on GitHub, then **Settings → Rules → Rulesets → New ruleset → New branch ruleset**.
2. **Ruleset name:** `main`. **Enforcement status:** Active.
3. **Target branches:** Add target → **Include default branch**.
4. Tick these rules:
   - **Restrict deletions**
   - **Block force pushes**
   - **Require a pull request before merging**. Under it, set **Allowed merge methods** to **Squash** only.
     Leave required approvals at 0: you are the only reviewer, and GitHub doesn't let you approve your own PR.
   - **Require status checks to pass**. Tick **Require branches to be up to date before merging**, then
     **Add checks** and add each of these, exactly as written:
     - `All checks passed` (covers specs, lint/format, typecheck/tests, web build, and every browser smoke and design-shot shard — so shard counts can change without editing the ruleset)
     - `PR title follows Conventional Commits`
     - `Secret scan`
     - `Dependency vulnerability scan`
5. Leave **Bypass list** empty, then **Create**.

**To check it works:** open any PR. The merge button stays grey until every check above is green.

**If GitHub says rulesets need a paid plan:** on the free plan, rules are enforced only on public
repositories. The checks still run on every PR and you can still see them. Only the hard block is missing,
so keep the habit of merging only green PRs.
