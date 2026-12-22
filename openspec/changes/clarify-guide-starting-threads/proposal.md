# Proposal: Make the guide clear on how to start a thread

## Why

Every connected project must know how to start a thread so the office seats it under the right teammate. A reader
who has never seen this repository, and in a cloud project sees only the pasted block, hits four gaps today:

- The block names one example role and no list, so it cannot tell which roles exist or when to use each. The full role
  list is in the guide's "Starting a thread" section without any description of what each role does.
- The block says to put two lines at the top of the thread's instructions. A thread started directly from the owner's
  own message has no instructions field: the owner's message is the first prompt, so the lines cannot be placed. The
  office then reads the role only from the title tag, and a missing tag shows the thread as "no role". Nothing in the
  guide says so.
- Nothing says what to do when the right role is unclear (the answer is Generalist), or which of the two copies of the
  role the office relies on.
- The guide asks the reader to "do both" without saying why, so a project may drop the title tag as redundant.

## What Changes

- The first shared rule is rewritten as one clear "starting a thread" line (exact words in design.md). It lists the
  eight roles, says Generalist is the answer when unsure, asks for the title tag always and the two lines whenever the
  starter writes the instructions, and says a thread started straight from the owner's message relies on its title tag.
- The guide's "Starting a thread" section gains a short table: each role, when to use it, and which phase of the work
  it covers. It also says why both the title tag and the two lines are used, what happens when only one is present and
  that a thread with neither is seated as a Generalist with its role not chosen.
- The version of the guide goes up by one and the change list says what a project does (replace the block once the
  owner agrees).
- The place where the pasted block is copied by the Connections card, the cloud guide and the install guide follows the
  shared rules, as before.

## Capabilities

### New Capabilities
- `guide-starting-threads`: what the guide and the shared rules say about starting a thread, the roles and when to use
  each, and what a thread started from the owner's message must carry.

### Modified Capabilities
None.

## Sign-off points

- The new first rule, word for word.
- The role descriptions in the table.
- Raising the guide version to 4 so projects on version 3 are asked to update.

## Out of scope

- Changing how the office reads a role. The reporter already reads the role from the first lines, a neighbouring pair
  of lines, or the title tag.
- Showing which projects follow an older guide on the office screen.
- Raising the 18-line cap: the change rewrites an existing line and adds none.

## What is not possible

- The rule is an instruction. A session can still start a thread without a role; the office then seats it as a
  Generalist with its role not chosen, and flags it, but cannot guess a role.
- A cloud project follows the new rule only after its block is replaced through a pull request the owner approves.

## Impact

- The guide page, the shared rules list and the guide version in the core package, and the tests that keep them equal.
- No new dependency, and nothing new leaves the computer.
