# Design: forks, clones and new computers

## Where the update repo comes from (in order)

1. `OFFICE_UPDATE_REPO` in `~/.parks-and-recs/office.env` (an `owner/name` check, same rules as pull request
   refs in `agent-event-schema.ts`).
2. The clone's `git remote get-url origin`, parsed for github.com (https and ssh forms). Other hosts are
   ignored.
3. The constant `lcnunes09/parks-and-recs` as the upstream fallback.

`GitHubReleases` takes the repo as a constructor argument; `OFFICE_REPO` becomes `UPSTREAM_REPO`. A small
`resolveUpdateRepo({ env, originUrl })` is pure and test-first. The value goes into `gh api` paths, so it is
validated against `^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$` like tags are.

## No releases

`releases/latest` returns 404 for a repo with none. Map that to a distinct `NoReleases` result, surfaced
through the existing update status as a "no releases yet" step with a follow-upstream action. The choice is
stored as `OFFICE_UPDATE_REPO` in office.env by the existing settings writer.

## Setup starter

`scripts/setup.sh`: `REPO="${PARKS_REPO:-<origin of the clone the script sits in, else upstream>}"`. A script
fetched through `gh api` has no clone, so the docs show `<your-github-name>/parks-and-recs` for forks.

## New or joining

Setup stores `OFFICE_MODE=joining|own` in office.env. The relay prompts in `office-settings.ts` run only for
`joining`. An existing office.env without the line, but with a relay address, counts as `joining`; without one
as `own`, so no existing computer is asked again.

## Neutral text

Replace the "Parks & Recs fun" workspace wording in `.env.example`, `office-settings.ts` (and its test),
`docs/install.md`. Computer examples stay Home-PC / Work-PC. Project owner secrets stay out of the repo.

## Risks

- Parsing a remote URL: only github.com, strict pattern, never passed to a shell (`gh` gets an argument list).
- A fork could follow upstream by mistake: only on the user's explicit answer.
