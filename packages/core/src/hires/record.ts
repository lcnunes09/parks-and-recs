import { z } from "zod";
import { ACCESSORIES, DESK_ITEMS, HAIR_STYLES, MAX_DESK_ITEMS } from "../team/roster.ts";
import type { AgentLook } from "../state/index.ts";
import type { HireRecord } from "./hires.ts";
import { parseIntroduction } from "./introduction.ts";

const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/);

const recordSchema = z.object({
  agentId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
  status: z.enum(["pending", "hired", "retired", "declined"]),
  name: z
    .string()
    .min(1)
    .max(40)
    // eslint-disable-next-line no-control-regex
    .regex(/^[^\u0000-\u001f\u007f<>]*$/),
  introduction: z.unknown(),
  look: z
    .object({
      skin: colour.optional(),
      hair: colour.optional(),
      style: z.enum(HAIR_STYLES).optional(),
      accessory: z.enum(ACCESSORIES).optional(),
      shirt: colour.optional(),
    })
    .optional(),
  desk: z.array(z.enum(DESK_ITEMS)).max(MAX_DESK_ITEMS).optional(),
  funBudget: z.boolean().default(false),
});

export type HireRecordResult = { readonly ok: true; readonly record: HireRecord } | { readonly ok: false };

/**
 * The one door for a hire record that comes back from the relay or the office's own database: the same
 * checks as an introduction, plus the owner's choices (name, look, desk), all from fixed tables or plain text.
 */
export function parseHireRecord(raw: unknown): HireRecordResult {
  const base = recordSchema.safeParse(raw);
  if (!base.success) return { ok: false };
  const intro = parseIntroduction(base.data.introduction);
  if (!intro.ok || intro.introduction.agentId !== base.data.agentId) return { ok: false };
  const { look, desk, ...rest } = base.data;
  return {
    ok: true,
    record: {
      agentId: rest.agentId,
      status: rest.status,
      name: rest.name,
      introduction: intro.introduction,
      funBudget: rest.funBudget,
      ...(look !== undefined ? { look: look as AgentLook } : {}),
      ...(desk !== undefined ? { desk } : {}),
    },
  };
}
