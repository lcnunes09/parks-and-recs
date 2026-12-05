# Tasks

## 1. Workspace and quality tooling

- [x] 1.1 Turn the root into an npm workspaces monorepo and add pinned Prettier, ESLint (typescript-eslint, eslint-plugin-security) and Vitest coverage config; verify `npm run lint`, `npm run format:check` and `npm run typecheck` pass on the empty workspace
- [x] 1.2 Add lefthook with pre-commit (format, lint, gitleaks on staged files) and pre-push (typecheck, unit tests); verify by committing a file containing a fake key and seeing it blocked

## 2. Continuous integration

- [x] 2.1 Expand `ci.yml` into parallel jobs (specs, format and lint, types, unit tests with coverage floor, build) with SHA-pinned actions, read-only permissions and npm cache; verify all jobs are green on this PR
- [x] 2.2 Add `security.yml` running gitleaks and osv-scanner on pull requests and weekly; verify a run is green and that a test PR with a fake secret fails
- [x] 2.3 Add `.github/dependabot.yml` for npm and GitHub Actions, weekly and grouped; verify GitHub shows Dependabot as enabled
- [x] 2.4 Add a PR-title check for Conventional Commits; verify a PR titled "update stuff" fails and "ci: add title check" passes
- [x] 2.5 Add a path-filtered Playwright job skeleton that activates when `apps/web` exists; verify it is skipped on this PR (done in add-office-view 6.3: the job runs on every PR now that `apps/web` exists)

## 3. Releases and local install

- [x] 3.1 Add `release.yml` that runs when the owner publishes a release, re-checks the tagged code, and attaches the package and its SHA-256 checksum; verify on the first published release
- [x] 3.2 Write failing tests for the updater (checksum mismatch stops, failed health check rolls back, last two versions kept), then implement `scripts/office-update` and `office:rollback`; verify with `npm test`
- [x] 3.3 Document install, update and rollback in plain language in `docs/install.md`; verify by following it on a clean folder

## 4. Owner setup

- [x] 4.1 Write a click-through guide for turning on branch protection for `main` (require PR, require the checks listed in design.md, squash merge only, block force pushes); verify the owner has completed it or recorded that the plan does not allow it

## Workflow follow-up

- After merge, the Release keeper archives this change.
