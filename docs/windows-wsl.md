# Running the office on Windows (with WSL)

On Windows, the office runs inside **WSL**, Windows's built-in Linux. The office then works exactly as it
does on Linux, with the same commands and the same safety rules. You set it up once; after that, updates
are the same `npm run office:update` as everywhere else.

> **Run Claude Code inside WSL too.** The office learns what your agents are doing from Claude Code's
> settings in the same Linux home folder. Claude Code running directly on Windows keeps its settings in
> your Windows user folder, which the office's connect command cannot see.

## 1. Check your WSL (once, in Windows)

Already have WSL? In **PowerShell**, run `wsl -l -v`. You need a distribution with **VERSION 2**. The
steps below say "Ubuntu"; if yours has another name, use that name wherever "Ubuntu" appears.

No WSL yet? Run `wsl --install -d Ubuntu`, restart if asked, then open Ubuntu and create your Linux user.

Everything below runs in your Ubuntu window unless it says "in Windows".

## 2. Turn on the background-service helper (once)

New Ubuntu installs usually have it on already. Check:

```bash
cat /etc/wsl.conf
```

If you do not see `systemd=true` under `[boot]`, add it:

```bash
printf '[boot]\nsystemd=true\n' | sudo tee -a /etc/wsl.conf
```

Then **in Windows PowerShell** run `wsl --shutdown`, and open Ubuntu again.

Let your services run even when no Ubuntu window is open:

```bash
sudo loginctl enable-linger "$USER"
```

## The quick way: one command (after steps 1 and 2)

Once steps 1 and 2 are done, the [setup command](install.md#set-up-a-computer-with-one-command) does steps 3, 4
and 6 for you, turns on "keep running with no Ubuntu window" (it asks before using `sudo`), and tells you if the
Windows login task from step 5 is missing. It works with bash or zsh. Then come back for step 5 if the report
lists it under "Needs you". The steps below are the same thing by hand.

## 3. Install the tools (once)

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs gh git
gh auth login
```

## 4. Get the project and install the office

```bash
git clone https://github.com/<your-github-name>/parks-and-recs.git ~/parks-and-recs   # your fork, or lcnunes09 for the original
cd ~/parks-and-recs
npx -y npm@12.2.3 ci             # the project uses npm 12; this borrows it, no sudo needed
npm run office:update            # installs the latest release into ~/.parks-and-recs
npm run office:install-service   # shows the service it will add and asks first
curl http://127.0.0.1:4317/health   # {"status":"ok"}
```

The first `office:update` ends with an error at the restart step, because the service does not exist
yet. That is expected; `office:install-service` starts it.

## 5. Keep WSL running after you log in to Windows (once, in Windows)

WSL switches itself off when nothing is using it, which would stop the office. A small login task keeps
it awake:

1. Open **Task Scheduler** → **Create Task…**
2. **General:** name it `Parks & Recs office`; choose "Run only when user is logged on".
3. **Triggers:** New → "At log on" → "Specific user" (you).
4. **Actions:** New → Program `C:\Windows\System32\wsl.exe`, arguments `-d Ubuntu --exec sleep infinity`.
5. **Settings:** untick "Stop the task if it runs longer than".

When you log in to Windows, this starts Ubuntu, and Ubuntu starts the office.

## 6. Connect Claude Code (inside Ubuntu)

Install and sign in to Claude Code inside Ubuntu, then:

```bash
cd ~/parks-and-recs
npm run office:connect-claude
```

Your Claude Code sessions in Ubuntu now show up in the office. To undo it: `npm run office:disconnect-claude`.

## Updating later

In Ubuntu, in the Parks & Recs folder:

```bash
git pull && npm ci && npm run office:update
```

`git pull` brings new commands into your copy; `office:update` installs the new office itself. If `git pull` complains
about `package.json` or `package-lock.json`, see "Update to the latest release" in [install.md](install.md).

Tip: git inside Ubuntu should keep Linux line endings. If you copied your Windows git settings, run
`git config --global core.autocrlf input` once in Ubuntu. The project now forces the right line endings
itself, so this is only a belt-and-braces setting.

## Opening the office from Windows

In Ubuntu, run `npm run office:open` in the Parks & Recs folder. Copy the link it prints and open it in your
Windows browser (Edge, Chrome or Firefox). After the first time, `http://localhost:4317` is enough in that
browser. The link holds your office's key, so do not share it. Windows passes `localhost` through to WSL. If it ever does not, add this to `C:\Users\<you>\.wslconfig`
and run `wsl --shutdown`:

```ini
[wsl2]
networkingMode=mirrored
```

## Where things live

Everything is inside Ubuntu, in the same places as on Linux (see [install.md](install.md#where-things-live)).
From Windows you can browse it at `\\wsl.localhost\Ubuntu\home\<your Linux user>\.parks-and-recs`, but do
not edit the key file from Windows.
