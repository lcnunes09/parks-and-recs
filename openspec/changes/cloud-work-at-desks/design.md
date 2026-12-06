# Design: Cloud work at the team's desks

## Context

On your computers the reporter maps a main session to `generalist` (Sam) and a roster helper to itself
(`DEFAULT_AGENT`, `toEvent`). In the cloud it maps a main session to `cloud:<last 8 of session id>`, which the
page treats as a Cloud crew member on the patio. The core already merges several sessions of one agent: the
most urgent decides the state, and `places` lists each busy session when they run on more than one computer.

## Decisions

1. **Same mapping everywhere.** The cloud reporter passes `DEFAULT_AGENT` instead of `cloudAgentFor`. One
   line, and cloud and local work can never disagree about who did it. Helpers are unchanged.
2. **Places include the cloud.** `placesOf` keys sessions by where they run: a computer's name, or
   `cloud:<environment>` for cloud work. Two cloud threads count as two places even in the same environment, so
   the card lists both. The page words each place ("Claude's cloud · Default", "Home-PC").
3. **The deciding session still names "Runs on".** The card's "Runs on" and "Started from" come from the
   most urgent session, as today.
4. **Remove, don't hide.** Patio desks, the Patio button, `cloud-crew.ts` names and the Team group are deleted,
   with their tests and the design screenshot, so there is no dead code to maintain. The snapshot keeps
   `cloudCrew: { on }` for the new "Cloud work" line.
5. **Old notes still work.** The office maps any `cloud:` agent id it still receives (from a reporter that
   hasn't updated) to the Generalist, so nothing breaks while cloud environments pick up the new hooks.

6. **Chat.** The work bubble used a fixed light blue, so dark mode put light text on it. It gets a colour token
   with a light and a dark value. The project tag in chat drops to the size of the small print. The starting
   line reuses `doingNow` without the session name or topic (both your words), so it matches the Team list.
   A per-agent memory of the last line and when it was said stops echoes, like the café's one-hour memory.

## Alternative considered

Each new cloud thread takes the next free teammate. More people would move, but a job would often show the
wrong role doing it (Kenji, the QA tester, writing a spec). You can pick it instead on the decision card.

## Risks

- Sam can look very busy when many threads run. His card lists each one, and the status counts stay honest.
