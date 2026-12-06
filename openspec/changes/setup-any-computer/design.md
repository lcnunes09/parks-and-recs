# Design: Set up the office on any computer with one command

## Shape: a small shell starter, then a tested TypeScript setup

```
setup.sh (bash, runs before Node exists)          office:setup (TypeScript, runs on Node 22)
 ├─ check OS: macOS or Linux/WSL                   ├─ office installed?      → npm run office:update
 ├─ git + gh present, gh signed in                 ├─ office.env: key, relay URL, read key,
 ├─ project at ~/dev/parks-and-recs                │   computer key, fun key, OFFICE_DEVICE, chmod 600
 │   (clone, or fast-forward pull)                 ├─ background service     → installService()
 ├─ Node >= 22.22.2 (brew / NodeSource)            ├─ WSL extras: systemd, linger, Windows login task
 ├─ npx -y npm@12.2.3 ci                           ├─ shell helpers block in ~/.zshrc or ~/.bashrc
 └─ exec node apps/server/src/setup/cli.ts         ├─ Claude Code hooks      → planConnect()
                                                   └─ report: address + done / already / skipped / needs you
```

**Why two parts.** Nothing but a shell exists on a brand-new computer, so the first part must be shell. It stays
as short as possible: only what has to happen before Node runs. Everything else lives in TypeScript, where it
is unit-tested with fakes like the existing service installer (`ServiceSystem`) and reuses code that already
knows the rules (`ensureToken`, `machineName`, `isDeviceName`, `installService`, `planConnect`). One rule, one
place: the setup never re-implements how office.env or the service file looks.

**Bash 3.2.** macOS still ships bash 3.2, so `setup.sh` avoids arrays-of-maps, `${var,,}` and `mapfile`. It is
run with `bash`, so it works the same whether your own shell is bash or zsh.

**How you run it.** The repository is private, so the starter is fetched with your own `gh` login:

```bash
gh auth login   # once per computer
bash <(gh api -H 'Accept: application/vnd.github.raw' repos/lcnunes09/parks-and-recs/contents/scripts/setup.sh)
```

`bash <(…)` keeps the keyboard connected to the script (a pipe into `bash` would not), so hidden prompts work.
Inside a clone, `npm run office:setup` (or `bash scripts/setup.sh`) does the same. The project folder is
`~/dev/parks-and-recs`, or the clone the script is run from, or `PARKS_DIR`.

## Steps: one small object each (SOLID)

```ts
interface SetupStep {
  readonly name: string;                 // "Relay read key"
  run(ctx: SetupContext): Promise<StepResult>;
}
type StepResult =
  | { status: "done" | "already" | "skipped"; note?: string }
  | { status: "needs_you"; note: string; link?: string };
```

`runSetup(steps, ctx)` runs them in order, collects results, and stops on the first thrown error (the report
names that step). Each step depends only on a `SetupSystem` port (files, commands, prompts, hidden prompts,
platform, hostname, env) injected by the CLI. Tests pass a fake that records calls, so no test touches the real
home folder, network or service manager. Adding a step means adding one object, not editing the runner
(open/closed).

## office.env editing

- The file is created by `ensureToken` (the office key, made on this computer and never asked for).
- A small pure module, `office-env-file.ts`, reads a setting, adds a line, and records a skip. It never rewrites
  existing lines, so keys you already have keep their exact value.
- Skips are kept as comment lines the office ignores: `# setup: skipped ANTHROPIC_API_KEY`. `--ask-skipped` asks
  for those keys again.
- After the step, the file is set to `0600` (and the folder to `0700`).

Prompts, in order:

| Setting                     | Prompt                        | Hidden | Optional | Check                          |
| --------------------------- | ----------------------------- | ------ | -------- | ------------------------------ |
| `OFFICE_RELAY_URL`          | Relay address                 | no     | yes      | `https://`, no spaces          |
| `OFFICE_RELAY_READ_KEY`     | Read key                      | yes    | yes      | at least `MIN_KEY_LENGTH`      |
| `OFFICE_RELAY_COMPUTER_KEY` | Computer key                  | yes    | yes      | at least `MIN_KEY_LENGTH`      |
| `ANTHROPIC_API_KEY`         | Fun-budget key (one computer) | yes    | yes      | starts `sk-ant-`               |
| `OFFICE_DEVICE`             | Computer name [hostname]      | no     | default  | `isDeviceName`                 |

The two relay keys are asked only when a relay address is set.

## Hidden input

The CLI reads secrets with the terminal's echo off (`process.stdin.setRawMode(true)`), printing nothing per
character, and restores the terminal on Enter, Ctrl+C and errors. Values live only in memory until they are
written to office.env, are never passed as command arguments (which other users can see in `ps`), never logged,
and never part of any error message. A key that fails its check says only "looks incomplete" and asks again.

## Shell helpers

The setup writes one marked block, so re-runs replace it in place instead of appending:

```sh
# >>> parks-and-recs >>>
parks-update() { cd "$HOME/dev/parks-and-recs" && git pull && npx -y npm@12.2.3 ci && npm run office:update; }
parks-open() { (cd "$HOME/dev/parks-and-recs" && npm run --silent office:open); }
# <<< parks-and-recs <<<
```

The file is chosen from your login shell (`$SHELL`): zsh → `~/.zshrc`, bash → `~/.bashrc` (and on a Mac with
bash, `~/.bash_profile`). An older hand-added `parks-update` line from the guide is left alone; the block comes
later in the file, so its version wins. The report says to open a new terminal.

## Node

`setup.sh` accepts Node ≥ 22.22.2 (the `engines` field). If it is missing or older: on a Mac, `brew install
node@22` (and links it); on Ubuntu, the NodeSource 22 commands from the WSL guide (asks for your password via
`sudo`). If neither fits (no Homebrew, no apt), it stops and links the guide. npm always runs as
`npx -y npm@12.2.3`, so the computer's own npm version never matters.

## Background service

`installService()` already supports both launchd (macOS) and `systemd --user` (Linux), so no new service code is
needed. The step treats an existing service file as "already". On WSL it first checks that systemd is running
(`/run/systemd/system`). If not, it reports "needs you" with the two commands from the WSL guide (they need
`sudo` and `wsl --shutdown`, which the setup must not run behind your back). It checks linger with
`loginctl show-user` and, if off, asks before running `sudo loginctl enable-linger`. It checks the Windows login
task with `schtasks.exe /Query /TN "Parks & Recs office"` and, if missing, reports "needs you" (WSL guide step 5).

## Claude Code hooks

Uses `planConnect()`: if it adds nothing, "already"; otherwise it shows the hooks and asks, exactly like
`office:connect-claude` (that CLI's connect logic moves into a function both share).

## Security

- Secrets: hidden prompt, memory only, written once to a `0600` file, never in arguments, output, logs or
  errors. Tests assert that no pasted value appears in any captured output.
- Commands run with argument lists (`execFile`), never a shell string, so nothing typed becomes a command.
- `sudo` is only used for installing Node and linger, each after a yes.
- The relay address must be `https://`. Nothing is sent anywhere by setup itself.
- The starter is fetched from your own private repository with your own `gh` login, over HTTPS.

## Trade-offs

- **Shell vs. Node for everything.** All-shell would be one file, but hard to test and easy to break on bash
  3.2. All-Node can't run before Node exists. The split keeps the untested part tiny.
- **Not a new dependency.** Hidden input with raw mode is about 30 lines, so no prompt library is added.
- **Skips remembered in office.env.** A comment line is visible and easy to delete by hand, unlike a hidden
  state file.

## Tests

- Unit: each step with a fake `SetupSystem` (fresh, half set up, finished; macOS, WSL with bash, WSL with zsh).
- Unit: office.env editing never changes existing lines, adds skip comments, sets `0600`.
- Unit: hidden prompt never writes the typed characters; secrets never appear in collected output.
- Script: `setup.sh` run by vitest with a temporary `HOME` and stub `git`, `gh`, `node`, `npx`, `brew`
  commands on `PATH`, checking clone vs. pull, Node version detection and the pinned npm.
