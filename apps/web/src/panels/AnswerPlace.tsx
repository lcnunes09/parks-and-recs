import { answerPlace } from "@parks-and-recs/core";
import type { AgentRow } from "../store/office-store.ts";

/**
 * Where to read an agent's answer: "Open the thread" (a link to that Claude cloud thread, opened in a new tab)
 * when the office knows it, otherwise plain words saying where the answer is. Never a button that does nothing.
 */
export function AnswerPlace({ row }: { readonly row: AgentRow }) {
  const place = answerPlace(row);
  return place.href === undefined ? (
    <span className="answer-place">{place.words}</span>
  ) : (
    <a className="answer-place" href={place.href} target="_blank" rel="noopener noreferrer">
      {place.words}
    </a>
  );
}
