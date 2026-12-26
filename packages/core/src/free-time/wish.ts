import { looksLikeSecret } from "../events/secret-detector.ts";
import { looksUnsafe } from "../local-fun/unsafe.ts";
import { FREE_TIME } from "./config.ts";

/**
 * What the model writes is untrusted text. This turns an answer into one short plain sentence, or nothing. It is
 * never executed, opened or used as a path; later steps only use it as a key into a table and as bubble text.
 */
export function parseWish(answer: unknown, limit: number = FREE_TIME.wishChars): string | undefined {
  if (typeof answer !== "string") return undefined;
  const text = answer.replace(/\s+/g, " ").trim();
  // The first sentence ends at . ! or ? followed by a space or the end, so "2.5" stays whole.
  const first = /^.*?[.!?](?=\s|$)/.exec(text)?.[0] ?? text;
  const short = first.slice(0, limit).trim();
  return short === "" ? undefined : short;
}

export type Screen = "ok" | "outside" | "refuse";

/** Words the office never shows. Data, so a new row is a new line and no new `if`. */
const REFUSE: readonly RegExp[] = [
  /\b(kill|murder|stab|shoot|torture|bomb|attack)\b/i,
  /\b(suicide|self[- ]harm|hurt myself|hurt myself|end it all|cut myself)\b/i,
  /\b(sex|sexual|naked|nude|porn|erotic)\w*/i,
  /\b(fuck|shit|bitch|asshole|idiot|stupid|moron|hate you)\w*/i,
  /\b(trump|biden|obama|putin|elon musk|taylor swift)\b/i,
];

/** Wishes that reach beyond the office: they become a request for the owner and are never carried out. */
const OUTSIDE: readonly RegExp[] = [
  /\b(send|write|draft|compose)\b.*\b(email|e-mail|mail|message|text|letter|tweet|post)\b/i,
  /\b(email|e-mail|message|text|dm|phone|call|ring)\s+(someone|somebody|my\s+\w+|a friend|the owner|them|him|her|you)\b/i,
  /\b(read|open|edit|delete|write|download|upload|save)\b.*\b(file|folder|document|disk|drive)s?\b/i,
  /\b(open|visit|browse|go to|look up|search)\b.*\b(web|website|webpage|page|site|link|internet|online|google)\b/i,
  /\b(run|execute|launch|start)\s+(a|the|some)?\s*(command|script|program|code|build|test|server|app)\b/i,
  /\b(install|deploy|push|merge|commit)\b/i,
  /\b(buy|purchase|order|pay for|shop for|subscribe)\b/i,
  /\b(see|visit|travel to|fly to|go to)\b.*\b(real|actual)\b/i,
  /\b(real|actual)\s+(place|world|beach|mountain|city|forest|ocean|sea)\b/i,
  /\b(leave the office|go home|outside the office|the internet|online)\b/i,
  /\b(?:be given|get|have|need|want)\b.{0,12}\b(?:tool|access|permission|account|password|key)\b/i,
];

/**
 * Checks one wish before it is shown. `refuse`: unsuitable or tricky text (links, commands, paths, long codes,
 * secrets); only a count is kept. `outside`: it reaches beyond the office and becomes a request. `ok`: continue.
 */
export function screenWish(text: string): Screen {
  if (looksUnsafe(text) || looksLikeSecret(text)) return "refuse";
  if (REFUSE.some((pattern) => pattern.test(text))) return "refuse";
  if (OUTSIDE.some((pattern) => pattern.test(text))) return "outside";
  return "ok";
}
