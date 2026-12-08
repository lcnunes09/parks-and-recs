## 1. Update source

- [ ] 1.1 `resolveUpdateRepo` (setting, origin url, upstream fallback), test first
- [ ] 1.2 `GitHubReleases` takes the repo; `NoReleases` result; wire in the CLI, test first
- [ ] 1.3 "No releases yet" status step and follow-upstream choice, test first

## 2. Setup

- [ ] 2.1 `setup.sh` uses the clone's own project or `PARKS_REPO`, test first
- [ ] 2.2 New-or-joining question, `OFFICE_MODE`, relay prompts only when joining, test first
- [ ] 2.3 Existing computers keep their behaviour (mode inferred from office.env), test first

## 3. Neutral text and docs

- [ ] 3.1 Neutral fun-budget wording in `.env.example`, prompts and install guide
- [ ] 3.2 README and install guide: setup line with your own GitHub name, fork and clone notes, joining vs own

## 4. Check

- [ ] 4.1 (You) Fork the project, run setup on a clean computer, choose "starting its own", then update
