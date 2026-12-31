# Introduce an agent to Parks & Recs

Any project can propose a new teammate without editing `team/roster.yaml`. Every introduction lands in **Needs
you → New teammates** as a waiting request. **The owner approves every hire inside the office** — an agent can
never approve, rename, or let itself go.

## Option 1: Local projects on this computer (including Antigravity)

Use the built-in helper command. It reads only `OFFICE_TOKEN` from your `office.env` and posts straight to
`http://127.0.0.1:4317/hires` (no relay URL or computer key required).

```bash
npm run office:introduce-agent -- \
  --id playtester \
  --name "Playtester" \
  --title "Game QA helper" \
  --role "Plays builds and logs bugs" \
  --runs-on local \
  --model claude-sonnet-4-6 \
  --project sonctka-plays \
  --area Testing \
  --schedule-words "When you run it"
```

You can also pass a JSON file or stdin:

```bash
npm run office:introduce-agent -- --json path/to/agent.json
```

### Pasteable instruction block for another project

Copy this into your project's `AGENTS.md`, `CLAUDE.md`, or task prompt when creating a new agent:

```markdown
## Introducing a new agent to Parks & Recs

When proposing a new agent for this project, do NOT edit `team/roster.yaml`.
Instead, introduce it to the local office with:

    npm run office:introduce-agent -- \
      --id <kebab-case-id> \
      --name "<Short name>" \
      --title "<Short job title>" \
      --role "<One-line description of what it does>" \
      --runs-on local \
      --model <model-id> \
      --project <project-name>

Optional flags: `--area "<Area>"`, `--schedule-words "<When it runs>"`,
and repeated `--sign-off <merge-to-main|delete-data|add-dependency|publish-release|approve-proposal>`.

Never send prompts, code, file contents, or secrets.
The introduction creates a waiting request in **Needs you → New teammates**.
Wait for the owner to press **Hire** or **Decline** in the office window — you cannot approve yourself.
```

## Option 2: Cloud or remote computers (relay)

Cloud tasks and remote computers keep using the relay endpoint:

```text
POST <RELAY_URL>/hires
Authorization: Bearer <CLOUD_WRITE_KEY or COMPUTER_KEY>
Content-Type: application/json
```

With the same JSON fields:

```json
{
  "agentId": "nightly-watcher",
  "name": "Nightly Watcher",
  "title": "Checks builds overnight",
  "role": "Reports red builds in the morning",
  "runsOn": "scheduled",
  "model": "claude-sonnet-4-6",
  "project": "my-project",
  "scheduleWords": "Every weekday at 9:00 AM",
  "signOff": []
}
```

Both local and relay introductions enter the exact same waiting list (at most 5 waiting, at most 12 hired) and
require owner approval inside an office window.
