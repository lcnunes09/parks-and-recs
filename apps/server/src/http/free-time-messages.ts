import type { RequestAction } from "@parks-and-recs/core";
import { z } from "zod";

/** An id as notes and the roster write it. */
const ID = /^[A-Za-z0-9._:-]{1,128}$/;

function json(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** The owner's tap on Accept, Decline or Snooze on a request: only the request's id and one of three words. */
export function parseRequestAction(
  text: string,
): { readonly id: string; readonly action: RequestAction } | undefined {
  const parsed = z
    .object({
      type: z.literal("request_action"),
      id: z.string().regex(ID),
      action: z.enum(["accept", "decline", "snooze"]),
    })
    .strict()
    .safeParse(json(text));
  return parsed.success ? { id: parsed.data.id, action: parsed.data.action } : undefined;
}

/** The owner's confirmed "Clear diary" for one agent. */
export function parseDiaryClear(text: string): string | undefined {
  const parsed = z
    .object({ type: z.literal("diary_clear"), agent: z.string().regex(ID) })
    .strict()
    .safeParse(json(text));
  return parsed.success ? parsed.data.agent : undefined;
}
