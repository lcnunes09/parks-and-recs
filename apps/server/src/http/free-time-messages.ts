import { NEED_IDS, SPOTS, type RequestAction, type SpotId } from "@parks-and-recs/core";
import { z } from "zod";
import type { WishRequest } from "../free-time/free-time.ts";

/** An id as notes and the roster write it. */
const ID = /^[A-Za-z0-9._:-]{1,128}$/;
const unit = z.number().min(0).max(1);
const coordinate = z.number().min(-200).max(200);
const point = z.object({ x: coordinate, z: coordinate }).strict();
const spotIds = SPOTS.map((spot) => spot.id) as [SpotId, ...SpotId[]];

const needsSchema = z
  .object(
    Object.fromEntries(NEED_IDS.map((need) => [need, unit])) as Record<
      (typeof NEED_IDS)[number],
      typeof unit
    >,
  )
  .strict();

const wishSchema = z
  .object({
    type: z.literal("wish_wanted"),
    agent: z.string().regex(ID),
    needs: needsSchema,
    mood: z.string().regex(/^[A-Za-z ]{1,24}$/),
    at: point,
    occupants: z.array(z.tuple([z.enum(spotIds), z.number().int().min(0).max(50)])).max(spotIds.length),
    floorTaken: z.array(point).max(30),
    free: z.array(z.object({ id: z.string().regex(ID), name: z.string().min(1).max(40) }).strict()).max(200),
  })
  .strict();

function json(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}

/** The page's "a free agent is ready for a break" message. Anything that does not fit exactly is ignored. */
export function parseWishWanted(text: string): WishRequest | undefined {
  const parsed = wishSchema.safeParse(json(text));
  if (!parsed.success) return undefined;
  const { type: _type, occupants, needs, ...rest } = parsed.data;
  return { ...rest, needs, occupants: new Map(occupants) };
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
