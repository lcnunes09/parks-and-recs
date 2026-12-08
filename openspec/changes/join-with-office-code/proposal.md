# Proposal: Join an office with an office code

## Why

A new computer needs a way to say "I belong to that office" (yours, or anyone's) or "I'm starting a fresh one".
The first idea was to ask on every new computer: "joining my office or starting my own?" and then to paste the
relay address and two keys by hand. That is easy to get wrong and doesn't help someone who is not you: they
cannot tell which office they are joining, and nothing stops a stranger who learns your relay address.

An **office code** replaces that question. One short code stands for one office.

## What Changes

- **Every office that shares has one office code.** It is made when you first turn on sharing. You find it in
  the office (in the Control tower, an "Office code" card) and copy it with one button. You can also print it in
  a terminal.
- **A new computer takes the code, or doesn't.** During setup it asks one thing: "Paste an office code to join
  that office, or press Enter to start your own." No code means its own office, with nothing shared. This
  replaces the "joining or starting its own" question from the earlier change, which no longer applies.
- **The code is a secret.** Treat it like a password. It is shown only on your own office, hidden until you press
  Show, and never written into the project, logs, chat lines, the shared notes or a pull request.
- **A computer that enters the code asks to join; you approve it.** The office that owns the code shows a "Needs
  you" item: "Work-PC wants to join your office", with Approve and Refuse. Until you approve, the new computer
  sees and shares nothing, and says "Waiting for the office owner to approve".
  Approval is **on by default**; the owner can switch it off for an office where every computer is their own.
- **A wrong code does no harm.** If the code is mistyped or no longer valid, setup says "That code didn't work"
  in plain words, saves nothing, and asks again or lets you start your own office.
- **If the code leaks, you replace it.** "Make a new code" stops the old code at once. Computers that already
  joined keep working. If a joined computer is lost, "Change the keys" locks every computer out and each one
  joins again with the new code.
- **Still the same for forks and clones.** Everything else in the earlier change (updates from the copy you run,
  the setup line, neutral wording) stays.

## Out of scope

- Several people sharing one office with separate rights (everyone in an office has the same access).
- Showing the code on a phone, or sending it for you by email or chat.
- Setting up the relay itself; that stays a one-time manual step.

## Capabilities

### New Capabilities

- `office-code`: the code that joins a computer to an office, how it is kept secret, approved and replaced.

### Modified Capabilities

- `computer-setup` (still pending): the "joining or starting its own" question becomes "paste an office code, or
  press Enter".

## Impact

- The relay (join requests and answers), the setup, a Control tower card, a "Needs you" item and the install
  guide. The setup question added by the earlier change is replaced, not kept.
- No new dependency.

## Sign-off

- You approve by merging this pull request.
- My recommendation, nothing for you to decide unless you disagree: approval **on** by default; one code carries
  the relay address and a join key, never the working keys.
