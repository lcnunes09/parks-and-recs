import { looksLikeSecret } from "@parks-and-recs/core";
import type { PullSummary } from "./github-port.ts";

const HEADINGS: readonly { kinds: readonly string[]; heading: string }[] = [
  { kinds: ["feat!", "fix!", "refactor!"], heading: "Breaking changes" },
  { kinds: ["feat"], heading: "New" },
  { kinds: ["fix"], heading: "Fixed" },
];
const OTHER = "Other";

/** The Conventional Commit type of a title (`feat`, `fix!`, ...), or "other". */
export function kindOf(title: string): string {
  return split(title)?.kind ?? "other";
}

/** Splits `type(scope)!: text` into its kind and its text, or nothing when the title is not in that style. */
function split(title: string): { kind: string; text: string } | undefined {
  const colon = title.indexOf(":");
  if (colon < 1) return undefined;
  const head = title.slice(0, colon).replace(/\([^()]*\)/, "");
  const breaking = head.endsWith("!");
  const type = breaking ? head.slice(0, -1) : head;
  if (!/^[a-z]+$/.test(type)) return undefined;
  return { kind: breaking ? `${type}!` : type, text: title.slice(colon + 1).trim() };
}

const plainTitle = (title: string): string => {
  const text = split(title)?.text ?? title;
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** A step that rewords the notes (Haiku within the work-token budget). Optional, and never trusted blindly. */
export type Polish = (draft: string) => Promise<string>;

/**
 * Notes from merged pull requests only (public text): grouped by kind, one plain line each with a link. The
 * optional polish step may reword them, but a result that looks like it holds a secret, or a failure, falls back to
 * the plain list, so the owner always gets clean notes.
 */
export async function buildNotes(pulls: readonly PullSummary[], polish?: Polish): Promise<string> {
  if (pulls.length === 0) return "";
  const sections = new Map<string, string[]>();
  for (const pull of pulls) {
    const kind = kindOf(pull.title);
    const heading = HEADINGS.find((h) => h.kinds.includes(kind))?.heading ?? OTHER;
    const title = plainTitle(pull.title);
    if (looksLikeSecret(title)) continue;
    sections.set(heading, [
      ...(sections.get(heading) ?? []),
      `- ${title} ([#${String(pull.number)}](${pull.url}))`,
    ]);
  }
  const order = [...HEADINGS.map((h) => h.heading), OTHER];
  const draft = order
    .filter((heading) => sections.has(heading))
    .map((heading) => `## ${heading}\n${(sections.get(heading) ?? []).join("\n")}`)
    .join("\n\n");
  if (polish === undefined || draft === "") return draft;
  try {
    const polished = await polish(draft);
    return polished.trim() !== "" && !looksLikeSecret(polished) ? polished : draft;
  } catch {
    return draft;
  }
}
