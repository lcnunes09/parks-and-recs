# Proposal: Tidy the office panels

## Why

On 2026-12-07 you looked at v0.13.0 and found five problems:

1. **You can't see Needs you.** The left column gives Team and Chat all the room, so Needs you is squeezed down to
   a sliver with its own tiny scrollbar. Soon Needs you is the most important part of the office.
2. **The chat runs away.** New lines arrive at the bottom, but the chat does not follow them, so you keep scrolling
   to see what just happened.
3. **Sam looks stuck.** Sam showed "Running a command, working for 12 min" long after anything happened. The office
   only says how long the state has lasted, not that it has heard nothing since.
4. **Projects shows "user", not your projects.** A cloud thread starts in its home folder (`/home/user`), and the
   office names a project after the folder a session started in. Projects also only lists projects someone is in
   right now, so parks-and-recs disappears whenever nobody is working.
5. **The Control tower is cluttered.** Its "Needs your OK" column lists what each agent would ask you, which reads
   like things waiting for you right now ("why is Needs you everywhere?"). Two banners repeat facts, and tool lists
   wrap one word per line, so each row is very tall. The Needs you card also stays on every page.

## What Changes

- **Needs you stays in sight.** It sits at the top of the left column and is never squeezed: one calm line when
  nothing waits, and up to about half the column when things do. Team and Chat share the rest, and each scrolls on
  its own.
- **The chat follows the newest line.** It stays at the bottom as lines arrive. If you scrolled up to read, it
  leaves you there and shows a small "↓ 3 new" button that takes you back down.
- **Quiet work says so.** When a working agent has sent no news for 3 minutes, its row says "no news for 12 min"
  and its dot turns hollow, so it no longer looks busy. The agent card shows "Last news 12 min ago". (When the
  office stops showing the agent as working at all is the separate cloud-status change, PR #194.)
- **Projects are named after their repository.** The name comes from the repository's GitHub name, so a folder
  named differently on one computer still counts as the same project. A cloud thread that starts in its home
  folder uses the one repository it finds there. Only the name leaves the session, as today.
- **Projects remembers your projects.** The Projects tab lists every project heard of in the last 30 days, newest
  work first, with who is in it now or "Last work 2 h ago". The "user" card from before this fix fades out after
  30 days.
- **Needs you lives in one place.** On Projects, Board, Tokens and Control tower the left column steps aside. While
  something waits, an orange "Needs you 2" button sits with the tabs and takes you back to it.
- **A calmer Control tower.** One quiet facts line ("Model rule: Sonnet 5.5 · Plan meter: off") replaces the two
  banners. "Needs your OK" becomes "Asks you before", with a line saying these are standing rules and that what
  waits right now is in Needs you. Tool lists fold to "6 tools" (click to see them), so each agent is one line.

The prototype shows all of this (v6.9): https://claude.ai/artifact/XzR2Ue1ipkGVCMiBd5E2aq

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `office-view`: Needs you pinned and in one place; Team and Chat share the column; quiet work; Projects remembers
  projects.
- `office-chat`: the chat follows the newest line.
- `agent-harness`: a calmer Control tower.
- `activity-reporter`: projects are named after their repository.

## Impact

- Hooks: the project name comes from the repository; a home start folder looks one level down.
- Office: remembers each project's last note (rebuilt from the history it already keeps).
- Window: left column layout, chat, quiet rows, Projects, Control tower, the tabs' Needs you button.
- No new dependency. 0 tokens. Nothing new leaves your computer or a session.
- Works with the other open changes: the house rule line leaves Team in PR #193 (this change removes the Control
  tower banners); Needs you items for cloud questions (PR #195) appear in the same pinned Needs you.
