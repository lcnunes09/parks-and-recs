/**
 * A new computer joins an office with its office code (join-with-office-code). Setup asks for the code at a hidden
 * prompt; with none, the computer starts its own office. A valid code makes a request the owner approves, and the
 * working keys come back sealed for this computer alone.
 *
 * The code, the join key, the private key and the working keys are secrets: none is ever shown, repeated or put in
 * the report. A wrong code says the same plain words, whatever was wrong with it.
 */
import { parseOfficeCode } from "@parks-and-recs/core";
import { makeJoinKeyPair, openKeys } from "../join/seal.ts";
import type { SetupSystem } from "./setup-system.ts";

/** Kept in the office's folder (0600) while a request waits, so a later run can look for the answer. */
export const PENDING_FILE = "join-pending.json";
/** How long setup waits for the owner at the terminal, and how often it asks the relay meanwhile. */
const WAIT_STEP_MS = 5_000;
const WAIT_STEPS = 24;

export type JoinOutcome =
  | { readonly kind: "own" }
  | { readonly kind: "waiting" }
  | { readonly kind: "refused" }
  | { readonly kind: "expired" }
  | { readonly kind: "joined"; readonly settings: Readonly<Record<string, string>> };

interface Pending {
  readonly id: string;
  readonly relayUrl: string;
  readonly joinKey: string;
  readonly privateKey: string;
}

const WRONG = [
  "That code didn't work. Check that all of it was copied, then paste it again,",
  "or press Enter to start your own office.",
];

const pendingPath = (system: SetupSystem): string => `${system.officeHome}/${PENDING_FILE}`;

function readPending(system: SetupSystem): Pending | undefined {
  const text = system.readFile(pendingPath(system));
  if (text === undefined) return undefined;
  try {
    const { id, relayUrl, joinKey, privateKey } = JSON.parse(text) as Record<string, unknown>;
    if ([id, relayUrl, joinKey, privateKey].every((value) => typeof value === "string"))
      return { id, relayUrl, joinKey, privateKey } as Pending;
  } catch {
    // an unreadable file is the same as none
  }
  return undefined;
}

/** Asks the relay for this request's answer once. Undefined when the relay could not be reached. */
async function lookOnce(system: SetupSystem, pending: Pending): Promise<JoinOutcome | undefined> {
  let answer: { status: number; text: string };
  try {
    answer = await system.request("GET", `${pending.relayUrl}/join/${pending.id}`, { key: pending.joinKey });
  } catch {
    return undefined;
  }
  if (answer.status === 404) return { kind: "expired" };
  if (answer.status !== 200) return undefined;
  try {
    const { status, sealed } = JSON.parse(answer.text) as { status?: unknown; sealed?: unknown };
    if (status === "waiting") return { kind: "waiting" };
    if (status === "refused") return { kind: "refused" };
    if (status === "expired") return { kind: "expired" };
    if (status === "approved" && typeof sealed === "string") {
      const keys = openKeys(sealed, pending.privateKey);
      if (keys === undefined) return undefined;
      return {
        kind: "joined",
        settings: {
          OFFICE_RELAY_URL: pending.relayUrl,
          OFFICE_RELAY_READ_KEY: keys.readKey,
          OFFICE_RELAY_COMPUTER_KEY: keys.computerKey,
        },
      };
    }
  } catch {
    // fall through
  }
  return undefined;
}

/** Says what the outcome means, and clears the request when it is over. */
function conclude(system: SetupSystem, outcome: JoinOutcome): JoinOutcome {
  if (outcome.kind === "waiting") {
    system.show(
      "Still waiting for the office owner. To look again later: bash scripts/setup.sh --ask-skipped",
    );
    return outcome;
  }
  system.removeFile(pendingPath(system));
  if (outcome.kind === "joined") system.show("Approved. This computer has joined the office.");
  if (outcome.kind === "refused")
    system.show(
      "The office owner said no. This computer keeps its own office. It can ask again with a new code.",
    );
  if (outcome.kind === "expired")
    system.show(
      "The request ended: nobody answered within a day. Ask the owner to look for it, then paste the code again: bash scripts/setup.sh --ask-skipped",
    );
  return outcome;
}

/** A request left waiting by an earlier run: look once. Undefined when there is none. */
export async function checkPendingJoin(system: SetupSystem): Promise<JoinOutcome | undefined> {
  const pending = readPending(system);
  if (pending === undefined) return undefined;
  const outcome = (await lookOnce(system, pending)) ?? { kind: "waiting" as const };
  return conclude(system, outcome);
}

/**
 * The question on a new computer. Resolves when the computer has its own office, has joined, or is waiting for
 * the owner (kept, so a later run can finish it).
 */
export async function askForCode(system: SetupSystem, deviceName: string): Promise<JoinOutcome> {
  system.show("Paste an office code to join that office, or press Enter to start your own.");
  for (;;) {
    const pasted = (
      await system.askHidden("Office code (nothing will show), or Enter to start your own: ")
    ).trim();
    if (pasted === "") return { kind: "own" };
    system.show("Office code (hidden): received");
    const code = parseOfficeCode(pasted);
    if (!code.ok) {
      for (const line of WRONG) system.show(line);
      continue;
    }

    const { publicKey, privateKey } = makeJoinKeyPair();
    const id = system.randomId();
    let status: number;
    try {
      ({ status } = await system.request("POST", `${code.relayUrl}/join`, {
        key: code.joinKey,
        body: JSON.stringify({ id, name: deviceName, publicKey }),
      }));
    } catch {
      system.show(
        "Setup could not reach that office's relay. Nothing was saved. This computer starts its own office.",
      );
      return { kind: "own" };
    }
    if (status === 429) {
      system.show(
        "Five computers are already waiting to join. Ask the owner to answer them, then try again later.",
      );
      return { kind: "own" };
    }
    if (status !== 202) {
      for (const line of WRONG) system.show(line);
      continue;
    }

    const pending: Pending = { id, relayUrl: code.relayUrl, joinKey: code.joinKey, privateKey };
    system.writeFile(pendingPath(system), JSON.stringify(pending), 0o600);
    system.show("Waiting for the office owner to approve this computer. Nothing is shared until they do.");
    for (let step = 0; step < WAIT_STEPS; step += 1) {
      const outcome = await lookOnce(system, pending);
      if (outcome !== undefined && outcome.kind !== "waiting") return conclude(system, outcome);
      await system.sleep(WAIT_STEP_MS);
    }
    return conclude(system, { kind: "waiting" });
  }
}
