# Proposal: Every thread gets its role, even when its first message is wrapped

## Why

Threads started from the project chat often show in the Threads panel as "No role yet", held by a teammate such as Sam
or Nova and titled with a branch name, although they were started with a role in the title and with the two labelled
lines (`Role:` and `Feature:`). The approved rule says the office reads those two lines, but it reads them only at the
very start of a message. In a project thread the first message the session receives does not start with them: it
opens with attachments and background text about the project, and the labelled lines come much later, often indented.
The thread's title is also not passed on as the session name, so the title tag never gets a chance either.

## What Changes

- **The labelled lines count anywhere in the first message**, not only at its very start. A `Role:` line and a
  `Feature:` line that sit next to each other are read wherever they appear, with any indent or quote mark in front.
- **The title tag is a second source that really works.** When the first message states the thread's title (as the
  project chat's background text does), a role tag at the start of that title is read as the role.
- **Order of trust is unchanged in spirit:** the labelled lines first, then the title tag; the first role found stays for
  the thread's life; a feature on the branch still wins over the line.
- **The privacy rule stays exactly as approved.** Only a role from the closed list of eight and a plain feature name
  are sent. The message, the title and every line that does not match never leave the computer.
- **Starters follow a clearer written rule** (docs and project instructions): put the role in the title, and put the
  two lines at the very top of the instructions you give a thread. Titles still matter, because they are the fallback.

## Out of scope

- Letting you choose the role from the panel (already built, `thread_roles`).
- Changing the list of roles or how teammates are seated.

## Capabilities

### New Capabilities

(none)

### Modified Capabilities

- `agent-state`: where the two labelled lines may sit, and the title tag as a working fallback.

## Impact

- The reporter reads more of the first message on your computer, but sends exactly the same kind of facts as before
  (a role word from the list, a plain topic name). No new data leaves the computer, no tokens, no new dependency.
- After merge the cloud reporter must be republished (`npm run office:publish-reporter`) and your computers updated
  (`parks-update`).

## Sign-off points

- **Reading further into the first message.** Before, only its first two lines were looked at; now the whole first
  message is searched for the pair of labelled lines (up to a size limit), still sending only matched values.
  Recommended: yes, it is the only way the lines work when the platform wraps the message. A pasted text that happens
  to contain a `Role:` / `Feature:` pair with valid values could be read as the thread's role; the first one found
  sticks and you can always change it from the panel.
