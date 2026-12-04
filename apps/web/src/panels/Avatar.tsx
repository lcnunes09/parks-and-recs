import { lookFor } from "../office-model/index.ts";
import type { AgentRow } from "../store/office-store.ts";

/**
 * A round badge with the agent's first letter in their shirt colour, as in the prototype. It only
 * decorates: the name is always written next to it, so screen readers skip it and the letter comes
 * from CSS (`data-initial`), not from the text.
 */
export function Avatar({ row }: { readonly row: Pick<AgentRow, "agentId" | "title" | "member"> }) {
  return (
    <span
      className="avatar"
      aria-hidden="true"
      data-initial={row.title.charAt(0).toUpperCase()}
      style={{ backgroundColor: lookFor(row.member).shirt }}
    />
  );
}

/** The CEO's gold badge: you. */
export function CeoAvatar() {
  return <span className="avatar ceo" aria-hidden="true" data-initial="You" />;
}

/** A project's name on its own soft colour, the same everywhere in the window. */
export function ProjectChip({ name, colour }: { readonly name: string; readonly colour: string }) {
  return (
    <span className="project" style={{ backgroundColor: colour }}>
      {name}
    </span>
  );
}
