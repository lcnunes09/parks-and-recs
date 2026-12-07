import { todayWords } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";

/**
 * Today's work tokens on a name tag in the room ("◈ 1.2M"; the mark comes from the style sheet), read aloud in
 * words. Nothing on a quiet day, so a free agent's tag stays short (spec: Tokens on the name tag in the room).
 */
export function TokenPill({ row }: { readonly row: AgentRow }) {
  const words = todayWords(row.work);
  if (words === undefined) return null;
  return (
    <span className="tok" role="img" aria-label={`Work tokens today: ${words}`}>
      {words}
    </span>
  );
}
