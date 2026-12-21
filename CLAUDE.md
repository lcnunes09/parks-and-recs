# Working on Parks & Recs

- Spec first: every behaviour change starts as an OpenSpec change (`/openspec-propose`) and waits for the
  owner's approval in a pull request before any code is written.
- Test first: red, green, refactor. Life-simulation code takes an injected, seeded random generator.
- Security: the server binds to localhost and checks OFFICE_TOKEN; hooks send only allow-listed metadata;
  approval gates fail closed; secrets come from `.env`, which is never committed.
- Token budget: office life costs 0 tokens. LLM calls only via the server, within the fun wallet
  (10k/agent/day), the shared growth pool (5k/day) and the Agent of the Week bonus (2k, once).
- Threads: start every thread with its role as the first words of the title (`Builder: ...`, `Spec writer: ...`,
  `Generalist: ...`) and put the two lines `Role: <role>` and `Feature: <topic or none>` at the very top of its
  instructions, one under the other (the office finds them anywhere in the first message, with the title tag as
  fallback);
  see `docs/thread-seating.md`. When a phase ends, write the hand-off note.
- Lean token habits: follow the five habits in `docs/lean-token-use.md` in every session (new thread per task,
  lightest approved model, helpers for wide searches and long logs, search before reading, effort to fit the task).
- Times use the computer's local time zone.
- Never merge to main, delete data or add a dependency without the owner's sign-off.
- Branches, commits and pull requests follow `CONTRIBUTING.md`: `<type>/<topic>` branches, Conventional
  Commits, small PRs that use `.github/pull_request_template.md`, marked ready only when green.
- Write for a Product Manager who is learning: explain why, in plain language.
