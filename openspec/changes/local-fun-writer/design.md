# Design

Technical notes. Product wording lives in the proposal and spec.

## Where

- `apps/server/src/budget/fun-desk.ts`: the `Writer` interface (`write(prompt, maxTokens)` returning lines, usage,
  `complete`) is the seam. FunDesk already checks every line, charges wallets and falls back when a writer throws.
- `apps/server/src/budget/anthropic-writer.ts`: the paid writer (unchanged).
- `apps/server/src/budget/fun-office.ts`: builds the budget only when a paid key is set. It must also build when the
  paid key is missing but Local fun is on (back-up mode with no key).
- New `apps/server/src/budget/local-writer.ts`, `choose-writer.ts`, `local-health.ts`.
- Web: a Control tower "Local fun" card (switch, mode, chip, today's count, check button) and the "local" mark on chat lines.
- Docs: `docs/local-fun.md` with the setup block.

## Approach

1. **`LocalWriter implements Writer`.** Calls an OpenAI-compatible chat endpoint on the local service
   (`/v1/chat/completions`), JSON output, `temperature` moderate, `max_tokens` from the caller, 20 s timeout (a 14B
   model on a GPU is quick, but the first call loads the model), no retries, `stream: false`. The answer goes through
   the same line check as today (`linesOf`, `checkLines`); small and mid-sized models break JSON more often than the
   hosted one, so an unparsable answer simply counts as a failed call. `complete` is false on a length stop.
2. **`ChooseWriter` (the composite).** Implements `Writer`, wraps the paid and local writers and the current mode
   read per call: `off` → paid only (today's code path, unchanged); `backup` → paid, then local when paid throws, has
   no key, or FunDesk reports no room; `replace` → local, then paid when local throws and the paid allowance has room.
   This keeps FunDesk untouched (open for extension, closed for modification) and each writer single-purpose.
   FunDesk's "no room" refusal happens before any writer is called, so "paid used up" needs a small port:
   `FunDesk` asks `writer.write` only after wallets pass. For local calls the wallets are not charged: usage is
   recorded with a source tag `local` and the charge is skipped (`funCharge` gets a `free` flag). A spend row with
   source `local` counts calls and minutes, never tokens against the purses.
3. **Local limits.** One request at a time (a one-slot queue), at most the existing banter cadence (60 s) and a daily
   cap on local calls per agent, counted in calls, set in `office.env` with a sensible default. Counted in the
   existing spend ledger as calls with zero cost so the chip's "lines today" is a query, not new storage.
4. **Health probe.** `GET /v1/models` (or the service's tags list) with a 2 s timeout, at most once per 30 s while on,
   and once on every switch-on or "Check" press. Results: `ready` (answers and the chosen model is listed),
   `model_missing`, `down`. The chip state is derived: off / ready / writing (a call is in flight) / not available.
5. **Settings.** Switch and mode are stored per computer (same store as the per-computer "Update by itself" switch),
   not in `office.env` (that holds secrets and addresses). The service address and model name live in `office.env`
   (`LOCAL_LLM_URL`, default `http://127.0.0.1:11434`; `LOCAL_LLM_MODEL`, default the 14B-class model named in the
   guide). The address is validated: host must resolve to loopback (127.0.0.0/8, `::1`, `localhost`); anything else
   is refused and the chip says Not available. Changes are broadcast like `budget_changed`, so the page updates.
6. **Prompts are shared.** `LocalWriter` receives the same `Prompt` the paid writer does, built by core from roster
   persona and day counts (allow-list). A test asserts that the local request body is byte-identical to the paid
   request's prompt text, so nothing extra can leak.
7. **Output filter.** Add a banned-pattern check in core next to `checkLines`: links, backticks, shell-like
   fragments, path-like strings, long hex or base64-shaped strings. Applies to every writer, paid included; a failing
   line is dropped.
8. **Marking lines.** `SaidLine` gains `source: "paid" | "local" | "written"`; the chat renders the "local" mark.
   Existing stored lines default to their old meaning.

## The local service (docs, not code)

A dedicated Ollama container named for the office (for example `parks-recs-ollama`), its own volume, port published on
`127.0.0.1` on a port that does not clash with the owner's other container, GPU enabled (RTX-class card with 16 GB
video memory: a 14B-class model at 4-bit fits with room), `--cap-drop ALL`, `no-new-privileges`, no host mounts, a
memory limit, and an internal network with no outbound gateway after the one-time model download. Download is the
owner's step, by model name, via a one-off command. Model names change quickly, so the name is a setting.
The guide lists: check Docker, check the GPU, start, pull, test speed (the tokens-per-second line), check it is on
the GPU, stop, remove. Not run on the owner's machine by this change; the speed test decides the daily cap defaults.

## Trade-offs in plain language

- A wrapper writer instead of an `if` inside FunDesk: slightly more code, but FunDesk keeps one job and each
  writer is testable alone.
- Switch stored per computer, not in the shared office day: matches how automatic updates work and avoids a
  computer without the service switching on a feature it cannot run.
- Dedicated container instead of the owner's existing one: another model download, but nothing for another
  project can be changed by mistake, and its network and mounts can be locked down for the office.

## Security

- Loopback only, validated; no authentication on the local service, so it is never published beyond `127.0.0.1`.
- The container gets no internet after the download, no mounts, no Docker socket, no extra privileges.
- Prompts use the allow-listed persona and counts only; output is untrusted, filtered, length-capped and only displayed.
- No new secret. The address and model name are not secrets; the switch is not read from the network.
- The switch can only be changed from the office page served on this computer (the same local check as the other settings).

## Risks

- A mid-sized model may drift or repeat; mitigated by the filter, the cadence cap and the written fallback.
- The model takes the graphics card from other work; one request at a time and the daily cap bound it. The model
  unloads when idle by the service's own rule.
- First call after idle is slow; the timeout and fallback make that invisible except a slightly later line.
