/** The reporter must never hold Claude Code up: half a second, then it gives up (spec). */
export const SEND_TIMEOUT_MS = 500;

export type SendOutcome = "sent" | "refused" | "unreachable";

export interface OfficeAddress {
  readonly port: number;
  readonly token: string;
}

/** Posts one note to the local office. Never throws: every failure becomes an outcome. */
export async function sendNote(note: object, { port, token }: OfficeAddress): Promise<SendOutcome> {
  try {
    const response = await fetch(`http://127.0.0.1:${String(port)}/events`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(note),
      signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
    });
    return response.ok ? "sent" : "refused";
  } catch {
    return "unreachable";
  }
}

/** The relay is on the internet, so it gets a little longer than the office next door, and never more. */
export const RELAY_TIMEOUT_MS = 2_000;

/**
 * Posts one note to the Cloud crew relay from a cloud session. It adds no key: the cloud environment's proxy
 * adds the write key (a network secret) on the way out, so the key is never in the session. Never throws.
 */
export async function sendToRelay(note: object, url: string): Promise<SendOutcome> {
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(note),
      signal: AbortSignal.timeout(RELAY_TIMEOUT_MS),
    });
    return response.ok ? "sent" : "refused";
  } catch {
    return "unreachable";
  }
}

/** One call to the local office for the waiting hook. Never throws: an unreachable office is `undefined`. */
export async function askOffice(
  request: {
    readonly method: "GET" | "POST";
    readonly path: string;
    readonly body?: object;
    readonly timeoutMs: number;
  },
  { port, token }: OfficeAddress,
): Promise<{ readonly status: number; readonly body: unknown } | undefined> {
  try {
    const response = await fetch(`http://127.0.0.1:${String(port)}${request.path}`, {
      method: request.method,
      headers: {
        authorization: `Bearer ${token}`,
        ...(request.body !== undefined ? { "content-type": "application/json" } : {}),
      },
      ...(request.body !== undefined ? { body: JSON.stringify(request.body) } : {}),
      signal: AbortSignal.timeout(request.timeoutMs),
    });
    const text = await response.text();
    return { status: response.status, body: text === "" ? undefined : (JSON.parse(text) as unknown) };
  } catch {
    return undefined;
  }
}
