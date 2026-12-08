# Design: office code

## Shape of the code

`office1-<base64url(JSON)>-<4 char check>`: a version, the relay address and a **join key** (random, 32 bytes).
The check characters catch typos before anything goes over the network. The code carries no working key: the
join key only lets a computer knock and read its own answer.

## Join flow (approval on, the default)

1. The new computer makes a key pair (X25519/Ed25519 via Node `crypto`), and sends `{name, publicKey}` to the
   relay with the join key: `POST /join`.
2. The relay stores it as pending. The owner's office polls the same way it reads notes and raises a Needs you
   item through the existing "ask" pipeline (name-the-ask-in-needs-you).
3. On Approve, the owner's office encrypts the READ and COMPUTER keys to the computer's public key and posts that
   to `POST /join/answer`. The relay never sees the keys in the clear.
4. The new computer polls `GET /join/<id>`, decrypts, and writes the keys to office.env (0600). Requests lapse
   after 24 hours. A refusal is stored as an answer with no keys.

With approval off, step 2 and 3 happen automatically on the owner's office when it next polls.

## Secret handling

The code is stored on the owner's computer in office.env as `OFFICE_CODE` (0600), with `OFFICE_JOIN_KEY` held by
the relay as a Worker secret the setup puts there over stdin (as for COMPUTER_KEY). The card reveals it through an
authenticated local call. Redaction: the code's prefix is added to the log redactor and to the shared-note and chat
filters. The setup prompt is hidden (existing hidden prompt).

## Replacing

- **New code:** a new join key replaces the old at the relay; keys in joined computers are unchanged.
- **Change the keys:** new READ and COMPUTER keys, a new join key; every computer must join again. This reuses the
  "new computer key" flow in setup (`makeComputerKey`).

## Setup changes

Remove the join/own question and `OFFICE_MODE` from the earlier change. The relay address and key prompts become
"Paste an office code, or press Enter". Existing computers with a relay keep working; they are not asked.

## Risks

- Anyone with the code can knock; approval is the real gate, which is why it is on by default.
- Relay: three new routes, cost kept low by the existing relay usage guard (one pending request per name).
- Needs a UX check by the UX designer for the Control tower card before build.
