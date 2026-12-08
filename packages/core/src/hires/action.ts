import { z } from "zod";
import { oneLine } from "./introduction.ts";
import { ACCESSORIES, HAIR_STYLES } from "../team/roster.ts";

const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/);

/** The owner's answers, from fixed words: nothing here is free text except a name, and that is one plain line. */
const actionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("hire") }),
  z.object({ action: z.literal("decline") }),
  z.object({ action: z.literal("let-go") }),
  z.object({
    action: z.literal("rename"),
    name: oneLine(40),
  }),
  z.object({
    action: z.literal("look"),
    look: z
      .object({
        skin: colour.optional(),
        hair: colour.optional(),
        style: z.enum(HAIR_STYLES).optional(),
        accessory: z.enum(ACCESSORIES).optional(),
        shirt: colour.optional(),
      })
      .strict(),
  }),
  z.object({ action: z.literal("fun-budget"), on: z.boolean() }),
  z.object({ action: z.literal("hire-stranger") }),
  z.object({ action: z.literal("ignore-stranger") }),
]);

export type HireAction = z.infer<typeof actionSchema>;

export const parseHireAction = (raw: unknown): HireAction | undefined => {
  const parsed = actionSchema.safeParse(raw);
  return parsed.success ? parsed.data : undefined;
};
