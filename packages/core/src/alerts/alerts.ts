import { z } from "zod";

/**
 * The parts of the louder "needs you" alert, each with its own switch (spec: needs-you-alert). The office
 * keeps one set for everyone, so every screen agrees; the server and the page check them with the same rule.
 */
export const NeedsYouAlertsSchema = z.strictObject({
  lantern: z.boolean(),
  pixel: z.boolean(),
  jumpKey: z.boolean(),
  tabCount: z.boolean(),
  /** One soft chime when the count goes up (office-siren). Off by default. */
  chime: z.boolean().default(false),
  /** The steady green lamp for ready-to-merge (office-siren). On by default. */
  greenLamp: z.boolean().default(true),
  /** "Quiet for 1 h": no chime until this time, in milliseconds since the epoch; null when not quiet. */
  quietUntil: z.number().nullable().default(null),
});

export type NeedsYouAlerts = z.output<typeof NeedsYouAlertsSchema>;
/** The parts with an on/off switch on her card (the quiet time is a button, not a switch). */
export type AlertPart = "lantern" | "pixel" | "jumpKey" | "tabCount" | "chime" | "greenLamp";

/** All on until you turn one off. */
export const ALERTS_ON: NeedsYouAlerts = {
  lantern: true,
  pixel: true,
  jumpKey: true,
  tabCount: true,
  chime: false,
  greenLamp: true,
  quietUntil: null,
};

/** The switches on your card, in order. One table, so a fifth part is one new row (Open/Closed). */
export const ALERT_PARTS: readonly { readonly part: AlertPart; readonly label: string }[] = [
  { part: "lantern", label: "Lantern over the desk" },
  { part: "pixel", label: "Pixel comes to tell you" },
  { part: "jumpKey", label: "N jumps to the next" },
  { part: "tabCount", label: "Count in the tab" },
  { part: "chime", label: "Chime when something new waits" },
  { part: "greenLamp", label: "Green lamp for ready to merge" },
];

/** How long "Quiet for 1 h" silences the chime. */
export const QUIET_MS = 3_600_000;

/** The switches, or undefined for anything that does not read as them (a broken row falls back to defaults). */
export function parseAlerts(value: unknown): NeedsYouAlerts | undefined {
  const parsed = NeedsYouAlertsSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}
