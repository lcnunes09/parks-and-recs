## 1. Setup engine

- [x] 1.1 Step runner and report (done / already / skipped / needs you, stop on failure), test first
- [x] 1.2 office.env editing: add missing lines only, skip comments, `--ask-skipped`, 0600, test first
- [x] 1.3 Hidden prompt that never echoes, and key checks, test first
- [x] 1.4 Steps: office installed, office.env keys and computer name, test first
- [x] 1.5 Steps: background service (launchd / systemd), WSL systemd, linger and login task, test first
- [x] 1.6 Steps: shell helpers block for zsh or bash, Claude Code hooks, test first
- [x] 1.7 `npm run office:setup` CLI wiring
- [x] 1.8 Make the computer key at its prompt ("new"): confirm, give it to the relay over stdin, show once, save, test first

## 2. Starter

- [x] 2.1 `scripts/setup.sh`: OS check, gh, clone or pull, Node 22, pinned npm ci, hand-over, test first

## 3. Docs

- [x] 3.2 `docs/cloud-crew.md` "Share between your computers" uses "new" on the first computer
- [x] 3.1 `docs/cloud-crew.md` "Add another computer", `docs/install.md` and `docs/windows-wsl.md` point to it

## 4. Check

- [ ] 4.1 (You) Run it on a second computer, then run it again and see "already set" everywhere
