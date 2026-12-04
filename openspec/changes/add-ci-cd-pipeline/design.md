# Design

## Context

The repository is an npm-workspaces TypeScript monorepo (`packages/core`, later `apps/server`, `apps/web`,
`packages/hooks`). It is private, owned by one person, and the product runs only on that person's computer.
CI runs on GitHub Actions. See proposal.md for why.

## Goals / Non-Goals

**Goals:**
- One fast, predictable pipeline that agents and the owner can rely on: green means safe to merge.
- Supply-chain safety: pinned actions, lockfiles, least-privilege tokens, secret and vulnerability scans.
- Releases that are repeatable, versioned and reversible on the owner's computer.

**Non-Goals:**
- Cloud deployment, multiple environments, or containers.

## Decisions

### 1. Pipeline stages (fail fast, cheapest first)

| Stage | Tool | Why |
| --- | --- | --- |
| Specs | `openspec validate --all --strict` | The spec is the contract; a broken spec blocks everything |
| Format and lint | Prettier, ESLint with typescript-eslint | Consistent, readable code; catches common bugs |
| Types | `tsc --noEmit` per workspace | TypeScript strict mode catches whole classes of errors |
| Unit tests | Vitest with coverage (floor: 90% lines on `packages/core`) | TDD safety net; the floor stops coverage from quietly dropping |
| Build | `npm run build` | Proves the release can actually be produced |
| Browser tests | Playwright (headless Chromium), added when `apps/web` exists | Checks that an event really moves an agent on screen |

| PR title | Conventional Commits title check (GitHub Action) | Squash merges use the PR title as the commit on `main` |

Jobs run in parallel where independent; the browser job only runs when web code changes (path filter).
*Alternative considered:* Biome instead of ESLint and Prettier: faster, one tool, but less mature plugin
coverage for React and Three.js. We can revisit.

Required checks for branch protection on `main`: specs, format and lint, types, unit tests, build, PR title,
and the secret scan. Merges use **squash merge** so each PR becomes one Conventional Commit on `main`.

### 2. Security scanning (free for a private personal repo)
- **gitleaks** in CI and in the pre-commit hook: blocks committed secrets before they spread.
- **osv-scanner** on the lockfile: known vulnerabilities in dependencies, fails on high or critical.
- **Dependabot alerts and version updates**: weekly, grouped, for npm and GitHub Actions.
- **ESLint security rules** (eslint-plugin-security) for risky code patterns.
- *Alternative considered:* GitHub CodeQL. Excellent, but code scanning on private repositories needs a paid
  GitHub plan; the tools above cover the main risks at no cost. Easy to add later.

### 3. Supply-chain hygiene
- Every action pinned to a full commit SHA with the version in a comment; Dependabot keeps the pins fresh.
- `permissions: contents: read` by default; only the release job may write, and only to releases.
- `npm ci` with the lockfile everywhere; `persist-credentials: false` on checkout.

### 4. Local guard rails with lefthook
- Pre-commit: format check, lint and gitleaks on staged files; pre-push: typecheck and unit tests.
- *Why lefthook over husky:* one small binary, parallel hooks, works across workspaces without extra scripts.

### 5. Releases: the owner publishes, a workflow packages

- The owner publishes a release in GitHub (pick a tag like `v0.1.0`, click "Generate release notes"). Release
  notes come from the merged PR titles, which the PR title check keeps in Conventional Commits form.
- Publishing triggers `release.yml`: it re-runs specs, lint, typecheck, tests and build on the tagged code,
  then attaches `parks-and-recs-<tag>.tgz` and its SHA-256 checksum to the release.
- *Changed from the first plan (release-please):* release-please opens its release PRs with the built-in token,
  and GitHub does not run checks on PRs opened that way, so they could never pass the required checks on
  `main` without a long-lived access token stored as a secret. For a one-person app, publishing by hand gives
  the same result with no stored token. We can switch later if releases become frequent.

### 6. What "deploy" means here
- `npm run office:update` on the owner's computer:
  1. Finds the latest release with the GitHub CLI (uses the owner's own login; no new secret).
  2. Downloads the package and verifies the checksum; stops if it does not match.
  3. Installs it next to the current version (keeps the last two), switches a `current` link.
  4. Restarts the background service (launchd on macOS, systemd on Linux, a scheduled task on Windows).
  5. Calls the local `/health` endpoint; if it fails within 30 seconds, switches back and restarts.
- `npm run office:rollback` switches to the previous version on demand.
- The local data folder (SQLite, settings) lives outside the versioned folders, so updates never touch it;
  a database migration always takes a backup first.

## Security

- No long-lived secrets in CI: releases use the built-in `GITHUB_TOKEN` with release-only permission.
- The updater verifies checksums and only talks to this repository's releases.
- Secrets scanning runs both before commit and in CI.

## Risks / Trade-offs

- [More checks make CI slower] → Parallel jobs, npm cache, path filters; target under 5 minutes per PR.
- [Dependabot noise] → Weekly schedule, grouped updates, one PR per ecosystem.
- [Branch protection on private repos may need a paid GitHub plan] → If unavailable, CI still reports
  status, and the team rule stays: agents never merge, and the owner merges only on green.
- [Background service setup differs per operating system] → Start with the owner's OS; others follow the
  same script interface.

## Migration Plan

Replaces the current single-job `ci.yml`. Rollback is reverting the merge.
