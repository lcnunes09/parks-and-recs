# Proposal: Agents have names

## Why

Today every agent is called by its job: "Builder", "Reviewer", "QA tester". That reads like an org chart, not
a team. You asked for each agent to have a personal name, with its role shown smaller: on the card when you
click an agent, and in the Team list if that makes sense.

Like the rest of the office, this costs **0 tokens**. Names live in the roster file, next to each agent's look
and desk items.

## What Changes

- **A name for every agent.** The roster gets an optional `name` for each agent, such as "Leo". The starting
  names (you can change any of them in `team/roster.yaml`):

  | Role           | Name  |
  | -------------- | ----- |
  | Generalist     | Sam   |
  | Spec writer    | Iris  |
  | UX designer    | Amara |
  | Builder        | Leo   |
  | Reviewer       | Priya |
  | QA tester      | Kenji |
  | Release keeper | Rosa  |
  | Inbox Manager  | Otto  |

- **The name leads everywhere.** The name tag over each head, the Team list, Needs you, For you, the Board and
  Projects all say the name.
- **The role is the small print.** As the UX designer, this is where the role shows, in the same small grey
  text the prototype already uses for "You · CEO":
  - **Team list:** "Leo" with "Builder" in small text after it, like your own row.
  - **Agent card:** the name as the heading, then "Builder · Writes the code" underneath.
  - **Board:** the name, with the role in small text below it, so a full table still says who does what.
  - Not on the name tag over the head, which stays short so the room is not crowded.
- **No name, no change.** An agent without a name in the roster shows its role, as it does today. A new hire
  is never nameless on screen.
- **Cloud crew** members are named after their session (or project), with "Cloud crew" as their role.

## How it touches the harness

Not at all. Names are display only. Status, Needs you and the Board still come only from what the hooks
report, and the agent's id (used by the hooks) does not change.

## Out of scope

- Agents choosing their own names when hired (phase 2, as the roster file already says).
- Renaming from the page. You rename in `team/roster.yaml`; the office picks it up on its next start.

## Sign-off points

- The starting names in the table.
- Role placement: small text in the Team list, card and Board; not on the name tag.
