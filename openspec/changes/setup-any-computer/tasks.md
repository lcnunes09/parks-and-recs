## 1. Setup engine

- [ ] 1.1 Step runner and report (done / already / skipped / needs you, stop on failure), test first
- [ ] 1.2 office.env editing: add missing lines only, skip comments, `--ask-skipped`, 0600, test first
- [ ] 1.3 Hidden prompt that never echoes, and key checks, test first
- [ ] 1.4 Steps: office installed, office.env keys and computer name, test first
- [ ] 1.5 Steps: background service (launchd / systemd), WSL systemd, linger and login task, test first
- [ ] 1.6 Steps: shell helpers block for zsh or bash, Claude Code hooks, test first
- [ ] 1.7 `npm run office:setup` CLI wiring

## 2. Starter

- [ ] 2.1 `scripts/setup.sh`: OS check, gh, clone or pull, Node 22, pinned npm ci, hand-over, test first

## 3. Docs

- [ ] 3.1 `docs/cloud-crew.md` "Add another computer", `docs/install.md` and `docs/windows-wsl.md` point to it

## 4. Check

- [ ] 4.1 (You) Run it on a second computer, then run it again and see "already set" everywhere
