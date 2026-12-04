# Security

Parks & Recs runs only on the owner's computer.

- The office server listens on `127.0.0.1` and rejects requests without the `OFFICE_TOKEN` shared secret.
- Reporter hooks send an allow-listed set of fields (agent, event type, tool name, project, time).
  Prompts, code, file contents and command arguments are never sent.
- The office can approve, deny or message a session. It never runs commands in other repositories.
- Approval gates fail closed: if the office is closed or no one answers, Claude Code shows its normal prompt.
- Agent text is displayed as plain text, never as HTML.
- The API key for fun and growth moments lives in `.env` on the server side only, with a spend limit set in
  the Claude Console.

Report a problem by opening a private issue in this repository.
