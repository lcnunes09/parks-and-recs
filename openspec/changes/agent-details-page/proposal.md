> Note (2026-12-23): the "Ask for a specific teammate" card is retired and descriptions now live inside each agent's
> definition; see `shared-agent-library`, which replaces the storage and sharing parts of this change.

# Proposal: A details page for every teammate, with descriptions the owner can edit

## Why

The office shows who each teammate is by name, job title and desk, but not what the teammate is for or when to
ask it. The owner cannot read that anywhere, cannot correct it, and threads have no single plain sentence to
choose by. Two nearby changes make this more pressing: hired teammates (introduced with a job line only) and the
upcoming "Ask for a specific teammate" card, which already needs a place to say what a new teammate does.

## What Changes

- **Every teammate has a short description.** One plain sentence or two: what the teammate does and when to use
  it. This covers the eight work roles, standing agents (such as the Inbox manager and the release keeper),
  outside-tool teammates, and every hired teammate. Extra teammates are not listed on their own: they share the
  description of the role they stand in for.
- **A details page, reached from the Board.** The Board gets a third view next to Threads and Teammates, called
  **Details**. It lists every teammate with portrait, personal name, job, where it runs, model, the description,
  and who last changed it. The owner can read it as a short handbook of the whole team.
- **The owner edits any description.** Each entry has Edit, Save and **Use the default** (back to the shipped
  words, where there is one). One entry is edited at a time. Nothing else about the teammate changes.
- **Where descriptions come from.** The eight roles and the standing agents come with a shipped description. A
  hired teammate arrives with the description its creator wrote in the introduction; the Hire card shows it in a
  new **Description** field the owner can change before pressing Hire. The "Ask for a specific teammate" draft
  card uses the same field.
- **The owner's words win, and stay.** An edit is never overwritten by a later introduction, an update to the
  shipped words or another computer's older copy.
- **Same on every computer.** With sharing on, edits travel through the owner's own relay like hires do, so the
  page reads the same on every computer; with sharing off they stay on this computer.
- **A teammate with no description says so, calmly.** The page shows "No description yet" with an Add link. It is
  never an alert, never counted in Needs you.
- **Threads.** For now threads see only the shipped descriptions of the eight roles (the shared rules already
  list the roles; a test keeps the two equal). Showing the owner's edited or hired descriptions to threads is a
  separate, later proposal (sign-off point 4).

## Out of scope

- Letting an agent write or edit a description after hiring (only the owner edits).
- Sending the owner's descriptions to threads, or any new way for a thread to read from the office.
- Changing a teammate's name, look, model or job title (they keep their own cards and rules).
- Choosing a thread's teammate by reading its text; the office still reads only role, feature, project and title.
- A drawing or any screen code. A UX drawing comes first, after the owner approves this spec.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `office-view`: the Details view on the Board and its editing.
- `agent-onboarding`: the description in the introduction and on the Hire card.
- `office-server`: keeping and sharing the owner's edits.
- `agent-state`: extras and unlisted teammates take their role's description.

## Impact

- One new plain-text field in the introduction (short, same checks as the other fields). Older introductions
  without it keep working.
- The relay keeps one more small list (descriptions) next to hires. It needs a relay deploy, which `parks-update`
  already does. No tokens, no new dependency, nothing sent to a model.
- Related changes: `new-agents-join-office` (introduction and Hire card), `suggest-specific-agent-when-none-fits`
  (draft card and the rule to propose a specific teammate), `continuous-office` (same data on every computer).

## Sign-off points

1. **Where the page lives.** Recommended: a third view, **Details**, on the Board beside Threads and Teammates.
   Alternative: its own top-level tab.
2. **How editing works.** Recommended: edit in place, one entry at a time, with Save and Use the default.
   Alternative: edit only from each teammate's card.
3. **Same on every computer.** Recommended: share through the relay like hires, owner's edit always wins.
   Alternative: keep edits on one computer only (simpler, but the page would differ between computers).
4. **Do threads see descriptions?** Recommended now: only the shipped roles' descriptions, through the shared
   rules, as today. Alternative later: the guide's copy-this block also lists hired teammates with their
   descriptions, pasted per project by the owner, so threads can pick the right specific teammate without any new
   way to read from the office.
5. **A teammate without a description.** Recommended: a calm "No description yet" with Add, never an alert.
   Alternative: block Hire until a description is given (stricter, but stops quick hires).
6. **Who is listed.** Recommended: roles, standing agents, outside-tool teammates and hires; extras share their
   role's entry. Alternative: list extras too.
