import { z } from "zod";
import { looksLikeSecret } from "../events/secret-detector.ts";
import { MODEL_NAME } from "../team/harness.ts";

/** Where a hired agent runs. A new place is one new word here (Open/Closed). */
export const RUNS_ON = ["scheduled", "cloud", "local"] as const;
export type RunsOn = (typeof RUNS_ON)[number];

/** The steps an agent may say need the owner's OK. Anything else it names is dropped, never stored. */
export const KNOWN_SIGN_OFF = [
  "merge-to-main",
  "delete-data",
  "add-dependency",
  "publish-release",
  "approve-proposal",
] as const;

/** An introduction is at most about 2 KB, so a request can never be a way to carry a document. */
export const MAX_INTRODUCTION_BYTES = 2048;

// Control characters (including line breaks) are not allowed in a one-line field.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f]/;

/** One plain line: no line breaks, no markup, nothing that looks like a key. */
export const oneLine = (max: number) =>
  z
    .string()
    .min(1)
    .max(max)
    .refine((text) => !CONTROL.test(text) && !/[<>]/.test(text))
    .refine((text) => !looksLikeSecret(text));

const shiftSchema = z.object({
  name: oneLine(60),
  task: oneLine(120),
  model: z.string().regex(MODEL_NAME).optional(),
});

// Plain z.object drops fields it does not know, so nothing extra is ever kept.
const introductionSchema = z.object({
  agentId: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
  name: oneLine(40).optional(),
  title: oneLine(40).optional(),
  role: oneLine(80).optional(),
  runsOn: z.enum(RUNS_ON),
  model: z.string().regex(MODEL_NAME).optional(),
  project: oneLine(60).optional(),
  area: oneLine(40).optional(),
  shifts: z.array(shiftSchema).max(5).optional(),
  signOff: z
    .array(z.string())
    .max(400)
    .default([])
    .transform((words) => [
      ...new Set(words.filter((w) => (KNOWN_SIGN_OFF as readonly string[]).includes(w))),
    ]),
  scheduleWords: oneLine(60).optional(),
});

export type Introduction = z.infer<typeof introductionSchema>;

export interface IntroductionError {
  /** The field that failed, such as "name". Empty when the whole input is wrong. */
  readonly field: string;
  /** Fixed words only: never the submitted value. */
  readonly reason: string;
}

export type IntroductionResult =
  | { readonly ok: true; readonly introduction: Introduction }
  | { readonly ok: false; readonly errors: readonly IntroductionError[] };

/**
 * The one door for a new agent's introduction (untrusted input). It checks every field, drops what it does not
 * know and refuses the rest, so everything past it receives a small, plain, secret-free record.
 */
export function parseIntroduction(raw: unknown): IntroductionResult {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw))
    return { ok: false, errors: [{ field: "", reason: "the introduction must be a JSON object" }] };
  if (JSON.stringify(raw).length > MAX_INTRODUCTION_BYTES)
    return { ok: false, errors: [{ field: "", reason: "the introduction is too long" }] };
  const result = introductionSchema.safeParse(raw);
  if (result.success) return { ok: true, introduction: result.data };
  return {
    ok: false,
    errors: result.error.issues.map((issue) => {
      const field = issue.path.map(String).join(".");
      return { field, reason: field === "" ? "the introduction is not valid" : `${field} is not valid` };
    }),
  };
}
