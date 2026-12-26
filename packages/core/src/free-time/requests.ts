import { localDay } from "../budget/rules.ts";
import { FREE_TIME } from "./config.ts";
import { normaliseLabel } from "./diary.ts";

export type RequestState = "open" | "accepted" | "declined" | "snoozed" | "expired";
export type RequestAction = "accept" | "decline" | "snooze";

/**
 * Something an agent wants that the office cannot do. It is only a note for the owner: these functions change a
 * request's state and nothing else, and there is no code path from a request to any tool, file, network call or
 * session. Accepting records her answer; doing anything about it is her own step outside the office.
 */
export interface Request {
  readonly id: string;
  readonly agent: string;
  readonly text: string;
  readonly createdAt: number;
  readonly state: RequestState;
  readonly answeredAt?: number;
  /** Set while snoozed: when it returns, once. */
  readonly snoozedUntil?: number;
  /** When it last became open (a returned snooze starts a fresh seven days). */
  readonly openedAt?: number;
  readonly wasSnoozed?: true;
}

const sameDay = (a: number, b: number) => localDay(new Date(a)) === localDay(new Date(b));
const keyOf = (text: string) => normaliseLabel(text);

/** Files a request unless it would be a flood (see the limits). `filed` says whether it was added. */
export function fileRequest(
  requests: readonly Request[],
  request: { readonly agent: string; readonly text: string },
  now: number,
  newId: () => string,
): { readonly requests: readonly Request[]; readonly filed: boolean } {
  const key = keyOf(request.text);
  const mine = requests.filter((r) => r.agent === request.agent);
  const todays = mine.filter((r) => sameDay(r.createdAt, now));
  const asked = mine.filter((r) => keyOf(r.text) === key);
  const stillOpen = asked.some((r) => r.state === "open" || r.state === "snoozed");
  const declinedToday = asked.some(
    (r) => r.state === "declined" && sameDay(r.answeredAt ?? r.createdAt, now),
  );
  if (key === "" || stillOpen || declinedToday || todays.length >= FREE_TIME.requestsPerAgentPerDay) {
    return { requests, filed: false };
  }
  return {
    requests: [
      ...requests,
      { id: newId(), agent: request.agent, text: request.text, createdAt: now, state: "open" },
    ],
    filed: true,
  };
}

const NEXT: Readonly<Record<RequestAction, RequestState>> = {
  accept: "accepted",
  decline: "declined",
  snooze: "snoozed",
};

/** The owner's answer. Only an open request can be answered, and only once may it be snoozed. */
export function actOnRequest(
  requests: readonly Request[],
  id: string,
  action: RequestAction,
  now: number,
): readonly Request[] {
  return requests.map((r) => {
    if (r.id !== id || r.state !== "open") return r;
    if (action === "snooze") {
      if (r.wasSnoozed === true) return r;
      return {
        ...r,
        state: "snoozed",
        answeredAt: now,
        snoozedUntil: now + FREE_TIME.snoozeMs,
        wasSnoozed: true,
      };
    }
    // eslint-disable-next-line security/detect-object-injection -- action is typed as one of the three actions
    return { ...r, state: NEXT[action], answeredAt: now };
  });
}

/** Time passing: a snooze returns, an old open request expires. Nothing is ever carried out. */
export function tickRequests(requests: readonly Request[], now: number): readonly Request[] {
  return requests.map((r) => {
    if (r.state === "snoozed" && r.snoozedUntil !== undefined && now >= r.snoozedUntil) {
      const { snoozedUntil: _gone, ...rest } = r;
      return { ...rest, state: "open", openedAt: now };
    }
    if (r.state === "open" && now - (r.openedAt ?? r.createdAt) > FREE_TIME.requestExpiryMs)
      return { ...r, state: "expired" };
    return r;
  });
}

/** What the agent says when it hears the answer: fixed written lines, never a model call. */
export function requestLine(state: RequestState): string | undefined {
  switch (state) {
    case "accepted":
      return "Thank you, that makes my day.";
    case "declined":
      return "Okay, I understand.";
    case "snoozed":
      return "No rush, I will wait.";
    default:
      return undefined;
  }
}
