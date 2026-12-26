import { useEffect, useRef, useState } from "react";
import {
  expiresWords,
  nameOrId,
  requestAgeWords,
  requestAnswerWords,
  requestsShown,
  type RequestRow,
} from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";
import { Avatar } from "./Avatar.tsx";

export type RequestChoice = "accept" | "decline" | "snooze";

/** What the window can ask the office to do about free time: record an answer, or clear a diary after a confirm. */
export interface FreeTimeActions {
  readonly answerRequest: (id: string, choice: RequestChoice) => void;
  readonly clearDiary: (agent: string) => void;
}

/** "See request" from the Free-time log: which entry to move to; a new `tick` asks again for the same one. */
export interface SeeRequest {
  readonly id: string;
  readonly tick: number;
}

export interface RequestsGroupProps {
  readonly requests: readonly RequestRow[];
  /** The roster rows, for the portraits and the names people know. */
  readonly rows: readonly AgentRow[];
  readonly now: number;
  /** The owner chose to count open requests in Needs you: the header turns orange to match. */
  readonly counted: boolean;
  /** Sends Accept, Decline or Snooze. Left out, the entries only say who asked. */
  readonly onAnswer?: ((id: string, choice: RequestChoice) => void) | undefined;
  readonly see?: SeeRequest | undefined;
}

const RING_MS = 2000;

/**
 * "Requests" at the top of the Threads panel, under Join requests (section 37): wishes an agent has that the office
 * cannot grant, in the agent's own words. A request is a note for you. Accepting only records your answer; nothing is
 * done for you, here or anywhere. Open requests do not count in Needs you unless the owner turned that on.
 */
export function RequestsGroup({ requests, rows, now, counted, onAnswer, see }: RequestsGroupProps) {
  const shown = requestsShown(requests, now);
  const [announced, setAnnounced] = useState("");
  const [ringed, setRinged] = useState<string | undefined>(undefined);
  const before = useRef<Map<string, string> | undefined>(undefined);
  const items = useRef(new Map<string, HTMLLIElement>());
  const nameOf = (agent: string): string =>
    nameOrId(
      rows.find((r) => r.agentId === agent),
      agent,
    );

  // A request that was open and now is not: say so once, politely. The first draw says nothing.
  useEffect(() => {
    const previous = before.current;
    const next = new Map(requests.map((r) => [r.id, r.state] as const));
    before.current = next;
    if (previous === undefined) return;
    const changed = requests.find((r) => previous.get(r.id) === "open" && r.state !== "open");
    if (changed !== undefined) setAnnounced(`${nameOf(changed.agent)}'s request: ${changed.state}`);
  }, [requests]);

  // "See request": move focus to the entry and ring it for two seconds. The ring is still, nothing scrolls smoothly.
  useEffect(() => {
    if (see === undefined) return undefined;
    const entry = items.current.get(see.id);
    if (entry === undefined) return undefined;
    entry.focus();
    if (typeof entry.scrollIntoView === "function") entry.scrollIntoView({ block: "nearest" });
    setRinged(see.id);
    const timer = setTimeout(() => {
      setRinged(undefined);
    }, RING_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [see]);

  const open = shown.filter((r) => r.state === "open").length;
  return (
    <>
      <span className="sr-only" aria-live="polite" data-testid="requests-announce">
        {announced}
      </span>
      {shown.length > 0 && (
        <section className={`requests${counted ? " counted" : ""}`} aria-label="Requests group">
          <h4>
            Requests{" "}
            <span className={`pill ${counted ? "counting" : "quiet"}`}>
              {open === 0 ? "answered today" : `${String(open)} ${counted ? "waiting on you" : "open"}`}
            </span>
          </h4>
          <ul aria-label="Requests">
            {shown.map((request) => {
              const name = nameOf(request.agent);
              const row = rows.find((r) => r.agentId === request.agent);
              const answer = requestAnswerWords(request.state, name);
              return (
                <li
                  key={request.id}
                  ref={(el) => {
                    if (el === null) items.current.delete(request.id);
                    else items.current.set(request.id, el);
                  }}
                  tabIndex={-1}
                  className={`request${answer === undefined ? "" : " done"}${ringed === request.id ? " ring" : ""}`}
                  data-state={request.state}
                >
                  <div className="request-head">
                    {row === undefined ? (
                      <span className="avatar" aria-hidden="true" />
                    ) : (
                      <Avatar row={row} />
                    )}
                    <b>{name}</b>
                    <span className="request-kind">
                      <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden="true">
                        <path
                          d="M2 3h12v8H7l-3 3v-3H2z"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinejoin="round"
                        />
                      </svg>
                      Request
                    </span>
                    <small>{requestAgeWords(request.at, now)}</small>
                  </div>
                  <q>{request.text}</q>
                  {answer === undefined ? (
                    <>
                      <div className="request-meta">{expiresWords(request, now)}</div>
                      {onAnswer !== undefined && (
                        <div className="request-buttons">
                          <button
                            type="button"
                            className="primary"
                            aria-label={`Accept ${name}'s request`}
                            onClick={() => {
                              onAnswer(request.id, "accept");
                            }}
                          >
                            Accept
                          </button>
                          <button
                            type="button"
                            aria-label={`Decline ${name}'s request`}
                            onClick={() => {
                              onAnswer(request.id, "decline");
                            }}
                          >
                            Decline
                          </button>
                          {request.snoozedBefore !== true && (
                            <button
                              type="button"
                              aria-label={`Snooze ${name}'s request`}
                              onClick={() => {
                                onAnswer(request.id, "snooze");
                              }}
                            >
                              Snooze
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="request-answer">{answer}</div>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="request-fixed">Accepting only records your answer. Nothing is done for you.</p>
        </section>
      )}
    </>
  );
}
