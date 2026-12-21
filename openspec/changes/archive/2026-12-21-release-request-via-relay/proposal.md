# Proposal: The release agent opens the Release card by itself

## Why

Rosa, the Release keeper, can already check a project, write the notes and show you a **Release** card. But the
card only appears when something asks your own computer's office to open it, and a cloud thread cannot reach your
computer. Today that means you, or someone you ask, has to run a command by hand just to get the card to show up.
That is the wrong job for you: you want the agent to ask, and you want to keep only the one decision that matters,
pressing **Release**.

## What changes

- **The agent asks through the relay.** A cloud thread (normally the Release keeper's) sends a short **release
  request**: the project and, if it wants, a version. It travels the same trusted path cloud threads already use to
  report in. No command on your computer, no folder access, no open port, no tunnel.
- **Your office picks it up when it next syncs.** Your office already reaches outward to the relay all day. When it
  finds a request, it checks it and, if everything is in order, **opens the Release card itself**.
- **The card says who asked.** It shows the thread, the role and the time of the request, next to the version, the
  notes and the checks you already see. A line the asker wrote is shown as "said by the thread", never as a fact.
- **Strangers are held aside.** A request that does not come from a thread your office knows is **never turned into
  a card by itself**. It sits in a small "Asked, not recognised" list on Rosa's release board where you can look at
  it and decide. It is quiet: it never counts toward Needs you, never sounds an alert and never appears in the column.
- **While your computer is off, requests wait.** The relay keeps them for a day. If your computer is back within a
  day, the card opens. If not, the request expires and the agent can see that it did.
- **The agent can see what happened to its request**: waiting, card open, released, "not now", held, not accepted,
  stopped, expired, replaced or refused with a plain reason. A stranger's request reads only "held". Only public facts are shared back (never notes, never your answers' wording).
- **Pressing Release stays yours alone**, on your computer, in an office window. The GitHub identity that publishes
  also stays on your computer.

## What this does not change

- A request is **not** an approval. Opening a card never publishes anything.
- The checks (known project, version format, main line green, nothing waiting to go first, changes since the last
  release) run exactly as today, and they run again when you press.
- Nothing new is installed on your side to listen: no port opens, no tunnel, no new secret enters your computer.

## What it costs in risk, said plainly

- **A leaked cloud key can ask, never publish.** The cloud key already lets someone send notes and introductions to
  the relay. With this change it could also send release requests. At worst that fills your Needs you with a card
  you do not recognise, or fills the held list. It cannot press Release, cannot reach GitHub, and cannot change what
  a card says beyond the project, the version and one short line that is labelled as unchecked.
- **The cloud key cannot prove which thread is asking.** Every cloud thread shares it. So "this is a known thread"
  is a filter against noise, not proof of who it is. That is why the card says who *claims* to be asking, why a
  request that does not match what your office has seen is held aside, and why you press Release yourself.
- **Requests can be replayed or spammed.** The relay and your office each limit how many may wait, one open card per
  project, and ignore a version you already declined for a day.
- **Mislabelled asker.** A thread could claim to be the Release keeper. The office compares the claim with what that
  thread has actually reported; a mismatch is held aside.

## Out of scope

- Approving or pressing Release for you, by the agent or by anyone else. A message from your own thread asking for one
  named version, as an OK for that single release, stays a separate, later change.
- Merging, changing code or touching branches in any project (never).
- Letting the office accept requests from outside your relay (a web page, a GitHub comment, an email).
- Screens: the card, the held list and Rosa's board already exist or are drawn; this change adds one line (who
  asked) and one list. The UX designer draws those before any screen code, as for every screen.
- Making the office reachable from the internet in any way.

## Decisions for you

1. **Which key may ask.** Recommended: the cloud key that cloud threads already use (nothing new to paste anywhere).
   Alternative: a separate, request-only key so a leaked cloud key could not ask at all, at the price of one more
   secret to put into each cloud environment, once.
2. **Who may ask.** Recommended: a thread that has reported to the office as the Release keeper (or as you, in a
   thread you started yourself) for that project. Alternative: any thread of the project.
3. **What happens to an unknown asker.** Recommended: held aside in a small list, with "Open the card anyway" as your
   own press. Alternative: dropped with a count only.
4. **How long a request waits while your computer is off.** Recommended: 24 hours. Alternative: 3 days (more
   convenience, but the main line may have moved).
5. **Limits.** Recommended: one waiting request per project (a newer one replaces the older), five waiting in total,
   and the same version you answered **Not now** is not re-asked for 24 hours. Alternative: looser or tighter numbers.
6. **How the agent sends it.** Recommended: one command in the cloud reporter the thread already has, so the agent
   never writes the web call by hand. Alternative: instructions in Rosa's definition to make the call herself.
7. **Does the asker hear the outcome.** Recommended: yes, public facts only. Alternative: fire and forget.

## Sign-off points

1. **This proposal** (merging the spec pull request), including your answers to the seven decisions.
2. **The card and the held list** get the UX designer's drawing and a design check before any screen code.
3. **Putting the relay online** with the new request routes (the existing update step does this; it needs your
   Cloudflare sign-in, as for any relay change).

## Capabilities

### New Capabilities

- `release-requests`: a cloud agent asks for a release through the relay; your office checks the request and opens
  the card, holds strangers aside, queues while your computer is off, and tells the asker what happened.

### Modified Capabilities

None. It builds on `release-management` (the card, the checks, the door), which is unchanged.

## Impact

- `apps/relay`: three small routes and a small table (the same pattern as introductions).
- `apps/server`: a puller that reads waiting requests, the checks, the held list, the answer back to the relay, and a
  restart-safe record of what it has already seen.
- `packages/core`: the request shape and its validation.
- `packages/hooks` (cloud reporter): one command to send a request.
- `team/agents/release-keeper.md`: how to ask. `docs/release-setup.md`: the by-hand call becomes the fallback.
- `apps/web`: one "asked by" line on the card and the held list; design first.
