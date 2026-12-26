# Design

Technical notes for the change. Product wording lives in the proposal and spec.

## Where

- `apps/server/src/release/github-api.ts`: `GitHubApi.#call` is the only place that calls `fetch`.
- `apps/server/src/release/release-door.ts`: `publish` calls `github.inspect` (about a dozen requests) before
  `createRelease`; `message()` keeps only `error.message`.
- `apps/server/src/release/release-desk.ts`: `#publish` keeps the old `checks` on the stopped entry.

## Approach

1. **Time limit and retry in `#call`, reads only.** `AbortSignal.timeout(10_000)` per attempt. For `GET`, up to 2
   retries (3 attempts) with 300 ms then 900 ms delay, on network errors (`TypeError` from fetch, abort) and on 502,
   503, 504. A real HTTP answer (401/403/404/422) is never retried. `POST` is attempted once: a repeated create could
   make two releases. The delay function is injected so tests run without waiting.
2. **Say the cause.** Undici reports `TypeError: fetch failed` with the real error in `error.cause.code`
   (`UND_ERR_CONNECT_TIMEOUT`, `ENOTFOUND`, `EAI_AGAIN`, `ECONNRESET`, `ETIMEDOUT`, `ENETUNREACH`) or `AbortError`.
   A small pure function `explainNetworkError(error): string` maps these to the product wording; unknown gives
   "GitHub could not be reached". `message()` in the door uses it. No raw cause text, headers or tokens are stored.
3. **Narrow check on publish.** A new port method `headOf(repo): Promise<string>` (default branch, then its commit,
   two requests) replaces `inspect` inside `publish`. Rules, tags and the rest are not re-read there. `inspect` stays
   for `request` and Check again. The `GitHubPort` fake gains the method.
4. **Honest stopped card.** `ReleaseEntry` gains `readAt` (epoch ms, set in `#refresh`); the web card shows "read at
   <local time>" in place of the green ticks when the entry is stopped with a network reason.

## Security

No new call is allowed: the allow-list in `callAllowed` is unchanged and still checked before every attempt.
Retries cannot create anything because only `GET` is retried.

## Risks

A retry that hides a real outage for a few seconds. Acceptable: three attempts add at most about 11 s per request.
