import { askedWords, type OfficeCodeView } from "../office-model/index.ts";

export interface JoinRequestsProps {
  readonly waiting: OfficeCodeView["waiting"];
  readonly now: number;
  /** Sends your Approve or Refuse. Left out, the rows only say who asked. */
  readonly onAnswer?: ((id: string, answer: "approve" | "refuse") => void) | undefined;
}

/**
 * "Join requests" in Needs you: a computer that has the office code and waits for your answer. The name comes from
 * that computer and is not checked, so the words say so. Nothing joins without your press of Approve.
 */
export function JoinRequests({ waiting, now, onAnswer }: JoinRequestsProps) {
  if (waiting.length === 0) return null;
  return (
    <ul className="join-requests" aria-label="Join requests" data-waiting>
      {waiting.map((request) => (
        <li key={request.id}>
          <span className="name">{request.name}</span>
          <span className="since">{askedWords(request.at, now)}</span>
          {onAnswer !== undefined && (
            <span className="answer-buttons">
              <button
                type="button"
                className="approve"
                aria-label={`Approve ${request.name}`}
                onClick={() => {
                  onAnswer(request.id, "approve");
                }}
              >
                Approve
              </button>
              <button
                type="button"
                className="deny"
                aria-label={`Refuse ${request.name}`}
                onClick={() => {
                  onAnswer(request.id, "refuse");
                }}
              >
                Refuse
              </button>
            </span>
          )}
        </li>
      ))}
      <li className="hint">
        The name comes from that computer and is not checked. Approve only if you just started setup on a
        computer of yours, or one you invited.
      </li>
    </ul>
  );
}
