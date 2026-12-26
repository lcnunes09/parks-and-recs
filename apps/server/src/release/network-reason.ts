/**
 * Plain words for why GitHub could not be reached. Node's fetch throws a generic `TypeError: fetch failed` and
 * hides the real reason in `error.cause.code`; this reads it and nothing else, so no address, header or token text
 * can end up on a card or in the History.
 */
const TIMEOUT = new Set([
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "UND_ERR_BODY_TIMEOUT",
  "ETIMEDOUT",
]);
/** The line closed under the office (a socket that sat unused while the office was busy, or a drop mid-answer). */
const CLOSED = new Set(["UND_ERR_SOCKET", "EPIPE"]);
const NOT_FOUND = new Set(["ENOTFOUND", "EAI_AGAIN"]);

const codeOf = (error: unknown): string | undefined => {
  if (typeof error !== "object" || error === null) return undefined;
  const code = (error as { code?: unknown }).code;
  return typeof code === "string" ? code : undefined;
};

/** Every code on the cause chain, outermost first. */
function codes(error: unknown): string[] {
  const found: string[] = [];
  let current: unknown = error;
  for (let depth = 0; depth < 4 && typeof current === "object" && current !== null; depth += 1) {
    const code = codeOf(current);
    if (code !== undefined) found.push(code);
    current = (current as { cause?: unknown }).cause;
  }
  return found;
}

export function explainNetworkError(error: unknown): string {
  if (error instanceof Error || error instanceof DOMException) {
    if (error.name === "TimeoutError" || error.name === "AbortError") return "GitHub did not answer in time";
    const found = codes(error);
    if (found.some((c) => TIMEOUT.has(c))) return "GitHub did not answer in time";
    if (found.some((c) => NOT_FOUND.has(c))) return "this computer could not find github.com";
    if (found.includes("ECONNRESET")) return "the connection was reset";
    if (found.some((c) => CLOSED.has(c))) return "the connection closed before GitHub finished answering";
    if (found.includes("ECONNREFUSED")) return "this computer could not open a connection to GitHub";
    if (found.some((c) => c === "ENETUNREACH" || c === "EHOSTUNREACH"))
      return "this computer has no route to GitHub";
    // Messages the office wrote itself ("GitHub answered 502") are already plain.
    if (/^GitHub (answered|did not answer|refused)/.test(error.message)) return error.message;
  }
  return "GitHub could not be reached";
}

/**
 * For the terminal: the kind of error and the codes on its cause chain (ENOTFOUND, ECONNRESET, ...). Never the
 * error's message text, which could quote a header or a key.
 */
export function errorTrace(error: unknown): string {
  const name = error instanceof Error ? error.name : typeof error;
  const found = codes(error);
  return found.length === 0 ? name : `${name}, ${found.join(" > ")}`;
}
