# Proposal

## Why

Threads from a project that joined the office after you last chose which projects to show did not appear in the
Threads panel at all, because the saved choice listed only the projects you had picked, so every later project was
left out without a word. There was also no way to tell, from the office, whether a missing thread had never been heard
or was heard and left out.

## What Changes

- A project that was not there when you made your project choice is new, and shows. Only a project you saw and left
  out stays hidden. A choice saved by an older office did not record what it knew, so it now reads as "show every
  project" once, and your next choice is remembered properly.
- The Control tower gets one quiet line: how many cloud threads from which projects the office heard in the last hour,
  and how many are not drawn with the reason (quiet for 30 minutes or more, a project's own chat, or hidden by your
  project choice). Counts and project names only; it never counts toward Needs you.
- The same place says, for each project whose cloud threads were heard before but not in the last hour, "No cloud
  thread heard from <project> in N hours", so a project whose cloud sessions send nothing is no longer silent.

Nothing changes in what the reporter sends, what the relay keeps or how threads are seated.

- A project thread whose title Claude does not send to the hooks is named by the `Thread title:` line of its wrapped
  first message, instead of showing only its branch name. Only that one plain line (80 characters at most) is sent.
