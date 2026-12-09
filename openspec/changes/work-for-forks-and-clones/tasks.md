## 1. Update source

- [x] 1.1 `resolveUpdateRepo` (setting, origin url, upstream fallback), test first
- [x] 1.2 `GitHubReleases` takes the repo; `NoReleases` result; wire in the CLI, test first
- [x] 1.3 "No releases yet" status step and follow-upstream choice, test first

## 2. Setup

- [x] 2.1 `setup.sh` uses the clone's own project or `PARKS_REPO`, test first
- [x] ~~2.2 New-or-joining question~~ replaced by the office code (change join-with-office-code)
- [x] ~~2.3 Existing computers keep their behaviour~~ not needed

## 3. Neutral text and docs

- [x] 3.1 Neutral fun-budget wording in `.env.example`, prompts and install guide
- [x] 3.2 README and install guide: setup line with your own GitHub name, fork and clone notes

## 4. Check

- [ ] 4.1 (You) Fork the project, run setup on a clean computer, then run the update (a fork with no releases offers the original)
