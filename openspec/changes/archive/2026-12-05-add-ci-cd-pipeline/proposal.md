# Proposal

## Why

Agents will write most of the code in this repository, often in parallel. The owner needs a safety net they
can trust without reading every line: every pull request is checked the same way, nothing reaches `main`
unless it passes, dependencies stay current, and installing a new version on the owner's computer is one
reliable command with an easy way back.

## What Changes

- **Continuous integration (CI)** on every pull request and push to `main`: spec validation, formatting and
  lint, type checking, unit tests with a coverage floor, build, browser tests once a UI exists, and security
  scans (secrets, dependency vulnerabilities, code patterns).
- **Pull request hygiene**: a check that the PR title follows Conventional Commits, so the squash-merge
  commit on `main` drives versions and the changelog correctly (rules in `CONTRIBUTING.md`).
- **Dependency hygiene**: Dependabot opens weekly, grouped update PRs for npm packages and GitHub Actions;
  every update goes through the same CI.
- **Local guard rails**: a pre-commit hook runs the fast checks and the secret scan before code leaves a
  machine, so most problems never reach CI.
- **Releases (CD)**: when the owner publishes a release on GitHub, the release notes are written from the
  merged PR titles, and a workflow re-checks the code and attaches a package plus checksum.
- **"Deploy" means install on the owner's computer**: one command (`npm run office:update`) downloads the
  latest release, verifies its checksum, keeps the previous version, restarts the office as a background
  service, runs a health check, and rolls back automatically if the health check fails.

### Out of scope

- Any hosting in the cloud: the office runs only on the owner's computer.
- Code signing and app-store style installers (can come later if needed).

### Sign-off points

- The owner approves this proposal.
- New dev dependencies: ESLint, typescript-eslint, Prettier, Vitest coverage, Playwright, lefthook,
  a PR-title lint action (GitHub Actions), gitleaks and osv-scanner (GitHub Actions / binaries). Approving the
  proposal approves these.
- Turning on branch protection for `main` in GitHub settings is done by the owner (a click-through guide is
  part of the tasks).

## Capabilities

### New Capabilities
- None. This change adds tooling only; it does not change how the product behaves (`skip_specs: true`).

### Modified Capabilities
- None.

## Impact

- `.github/workflows/` (ci.yml expanded, new security.yml and release.yml), `.github/dependabot.yml`.
- Root `package.json` scripts, ESLint/Prettier/Vitest config, `lefthook.yml`.
- New `scripts/office-update` installer with its own tests.
- GitHub repository settings: branch protection on `main` (owner action).
