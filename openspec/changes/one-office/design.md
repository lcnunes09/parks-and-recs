# Design: One office on all your computers

## Context

- Each computer runs its own office server on `127.0.0.1`, with its own history (`office.db`). The server must
  stay localhost-only (CLAUDE.md).
- The Cloud crew relay (`apps/relay`, Cloudflare Worker + one Durable Object) already accepts allow-listed notes
  with a write key, keeps them in order for 24 hours, and hands them out with a read key. Each office already
  polls it every 5 seconds (`apps/server/src/relay/relay-collector.ts`).
- The core engine already keeps several sessions per agent and picks the one that decides the shown state.

## Goals / Non-Goals

**Goals:** the same status, Needs you, For you, Board and Control tower on every computer within seconds; no
listening port; the same allow-list end to end; each office still works alone when the relay is down.

**Non-Goals:** the same positions for walking agents on every screen (office life is per browser by design);
sharing the full history older than 24 hours; offices for more than one person.

## Decisions

### 1. Every office both sends and collects

When `OFFICE_RELAY_URL`, `OFFICE_RELAY_READ_KEY` and the new `OFFICE_RELAY_COMPUTER_KEY` and `OFFICE_DEVICE`
are set, the office forwards every note its own hooks send it (after its own checks) to `POST /notes` on the
relay, and keeps collecting with the read key as today. Forwarding is queued and best-effort: a relay outage
never slows the local office, and notes older than a few minutes are dropped instead of sent late.

*Why:* one path for everything (local, other computers, cloud), and no office ever accepts a connection.

### 2. A computer key, and the relay says where a note came from

The relay gets a third secret, `COMPUTER_KEY`. Notes sent with the cloud write key keep being stamped
`runsIn: "cloud"`. Notes sent with the computer key must carry `device` (1–24 characters, letters, numbers,
spaces and dashes) and are stamped `runsIn: "computer"`. The relay strips any `runsIn` or `device` the sender
put in a cloud note.

*Why:* a cloud session can never pass for one of your computers, and either key can be rotated alone.

*Built as (PR for tasks 1.1–1.2):* a computer's note keeps the place its hook reported (terminal, desktop,
editor) instead of a plain "computer", because the card already words those; it may never say "cloud", which
the relay drops. Each computer note must also carry the office's `installId` (decision 3). A computer sends a
list of 1–20 notes, taken whole or not at all; the cloud key still sends one note. The relay's rate limit rises
from 20 to 40 notes a second so one full batch from each computer fits.

### 3. An office skips its own notes

The computer's name defaults to the machine's own name (its host name up to the first dot, cut to 24
characters, any other character dropped), so the owner's PC shows as "Home-PC" with nothing to set (owner's
note on approval, 2026-12-05). `OFFICE_DEVICE` in `office.env` overrides it.

Each note from a computer carries its `device`. When an office collects, it skips notes whose `device` is its
own `OFFICE_DEVICE`, because it already recorded them locally. Device names must differ between computers; the
office refuses to start sharing if the relay already has recent notes from another office that uses the same
name and a different install id (a random id kept in `office.env`).

### 4. One agent on two computers

Sessions are already tracked per session id, and session ids differ between computers, so an agent can hold a
session on each. The shown state comes from the most urgent session (blocked, then working, then replied, then
free), as today for two local sessions. Each session remembers its `device`, so the card can say "Runs on
Laptop" and list both sessions when there are two.

### 5. History

Each office's history (`office.db`) records notes from other computers as they arrive. An office that was off
for more than 24 hours misses the other computers' notes from that time; its live view is right again within
seconds of starting. This is accepted: the live office is the point, and each computer keeps its own history.

## Risks / Trade-offs

- **Cloudflare sees more.** Local activity facts now pass through the relay. Mitigation: the same allow-list,
  the topic never leaves its computer, 24-hour retention, and sharing is off until set up.
- **A leaked computer key** lets someone add fake computer notes. They still pass the allow-list, and rotating
  the key stops them.
- **Free-plan limits.** Two offices polling every 5 seconds is about 35,000 requests a day, plus one request per
  forwarded note (a busy day is a few thousand). That stays well under the 100,000 daily requests. Forwarded
  notes are sent in small batches of up to 20 per request to keep it that way.
- **Same device name on two computers** would hide notes. The install-id check refuses it with a clear message.
