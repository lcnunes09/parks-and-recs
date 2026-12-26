import { looksLikeSecret } from "../events/secret-detector.ts";
import { looksUnsafe } from "../local-fun/unsafe.ts";
import { BANTER_CHARS, type SaidLine } from "./prompt.ts";

export interface LineLimits {
  /** Fewest and most lines in the answer. */
  readonly min: number;
  readonly max: number;
  /** Longest line, in characters. */
  readonly chars: number;
}

/** A meeting's conversation: two to four lines. */
export const BANTER_LINES: LineLimits = { min: 2, max: 4, chars: BANTER_CHARS };
/** An invite: one line from the one who asks. */
export const INVITE_LINE: LineLimits = { min: 1, max: 1, chars: BANTER_CHARS };

/**
 * Checks a model's answer before anyone says it: the right number of lines, each from one of the speakers, one
 * sentence on one line within the length, with nothing that looks like a secret. One bad line refuses the whole
 * answer, so the conversation falls back to written lines (fail safe).
 */
export function checkLines(
  answer: unknown,
  speakers: readonly string[],
  limits: LineLimits,
): SaidLine[] | undefined {
  if (!Array.isArray(answer) || answer.length < limits.min || answer.length > limits.max) return undefined;
  const lines: SaidLine[] = [];
  for (const item of answer as unknown[]) {
    if (typeof item !== "object" || item === null) return undefined;
    const { speaker, text } = item as Record<string, unknown>;
    if (typeof speaker !== "string" || !speakers.includes(speaker) || typeof text !== "string")
      return undefined;
    const trimmed = text.trim();
    if (trimmed === "" || trimmed.length > limits.chars || /[\r\n]/.test(trimmed)) return undefined;
    if (looksLikeSecret(trimmed) || looksUnsafe(trimmed)) return undefined;
    lines.push({ speaker, text: trimmed });
  }
  return lines;
}
