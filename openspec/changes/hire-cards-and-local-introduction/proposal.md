# Proposal: Hire cards and local agent introduction

## Why

The office already knows how to store hired teammates, keep them in sync across your computers, and hold
strangers aside. What is missing is the last mile you actually see and use:

- Projects on this same computer (especially Antigravity projects) have no simple way to introduce a proposed
  agent directly to your local office. Today, introductions only come through the cloud relay, which asks for
  relay details and keys a local project does not need.
- You have no screen yet to review a waiting request, rename it, approve or decline it, spot a newly hired
  teammate who has not reported yet, or let a hired teammate go.
- Creators in other projects have no single, reusable helper or pasteable instruction block to introduce a new
  agent without hand-editing team files.

This change closes those gaps while reusing everything already built for hiring. One queue, one approval rule,
and the same office view on every computer you use.

## What Changes

- **Local introduction path for projects on this computer.** A project running on the same computer can
  introduce a proposed agent straight to the local office, using the office's local key only. It never needs
  a relay address or a computer key. Cloud and remote computers keep using the relay as before. Both paths feed
  the exact same waiting list.
- **One reusable way for any project to introduce an agent.** A small helper command and a short pasteable
  instruction block let any project propose an agent with its name, job, where it runs, model, and project —
  without editing team files by hand.
- **Hire cards in Needs you and across the office.**
  - Waiting requests appear as orange rows in Needs you with a single button to open the Hire card.
  - The Hire card shows every detail the creator sent (clearly marked as the creator's words), lets you rename
    the agent, and offers **Hire** and **Decline**.
  - A newly hired teammate sits at its desk with a clear **New** mark until it sends its first real note.
  - A hired teammate's card includes a **Let go** button with one confirmation that explains the real task keeps
    running until you pause or delete it where it was created.
  - Every browser and computer watching the office sees the exact same waiting list, hires, renames, and
    retirements in real time.
- **Safety and approval boundaries.** An agent can never approve itself, rename itself, or let itself go —
  neither from the cloud nor from a local project on this computer. Only you pressing **Hire**, **Decline**,
  **Rename**, or **Let go** in the office changes who is hired.
- **Readable office limits enforced.** The waiting list keeps room for at most five waiting requests, and the
  office keeps at most twelve hired teammates at a time, matching the earlier hiring decision.

## Out of scope

- Building any specific new agent (for example, a game or usage-checking agent) in this change.
- Changing, pausing, or deleting an agent's real task in Antigravity, Claude Code, or the cloud.
- Automatic hiring or trusted creators that skip your approval.
- Adding new work roles for thread seating (hired teammates remain standing teammates, not thread roles).
- Drawing screens in this pull request. The UX designer designs the Hire card, the New desk mark, and the
  Let go confirmation before any screen code is built.
- Changing the existing relay introduction path for cloud or remote computers.

## Assumptions

- Local introductions from a project on this computer enter the same waiting queue as relay introductions and
  are shared with your other computers when a relay is connected.
- Existing hired records, stranger holds, and model approval alerts continue to work without migrating old data.
- Reintroducing an agent that is already hired or already let go is refused instead of creating a duplicate card.
- Because the local introduction helper runs on your computer, it talks only to the local office and never sends
  prompts, code, file contents, or secrets.

## Sign-off points

1. **This proposal** (approving and merging this spec pull request).
2. **UX prototype and design check** (the UX designer designs the Hire card, the New mark on the desk, and the
   Let go confirmation before any screen code is written).
3. **Final walkthrough** (after building, introducing a test agent from a local project, approving it, checking
   two browser windows agree, and letting it go).

## Capabilities

### Modified Capabilities

- `agent-onboarding`: adds the local introduction path, the reusable introduction helper and snippet, the
  owner-only approval rule for local projects, and enforces the twelve-hired and five-waiting limits.
- `office-view`: adds the Hire card in Needs you, the New mark for newly hired teammates, the Let go button on
  hired teammates' cards, and live agreement across every browser window watching the office.

## Impact

- Local office server: accepts local introductions, keeps owner decisions separate from introductions, enforces
  the waiting and hired caps, and pushes hiring updates live to every open office window.
- Local office helper and docs: adds a simple local introduction command and a pasteable project instruction
  block so any project can introduce a proposed agent.
- Office browser client (after UX design approval): shows waiting requests in Needs you, the Hire card, the
  New mark on newly hired desks, and the Let go button with confirmation on hired teammates' cards.
- Relay and core hiring rules: unchanged contract for cloud and remote computers; existing sync keeps every
  office in agreement.
