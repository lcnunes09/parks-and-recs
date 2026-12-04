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
