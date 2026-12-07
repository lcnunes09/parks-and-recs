import { z } from "zod";

/**
 * The four parts of the louder "needs you" alert, each with its own switch (spec: needs-you-alert). The office
 * keeps one set for everyone, so every screen agrees; the server and the page check them with the same rule.
 */
export const NeedsYouAlertsSchema = z.strictObject({
  lantern: z.boolean(),
  pixel: z.boolean(),
  jumpKey: z.boolean(),
  tabCount: z.boolean(),
});

export type NeedsYouAlerts = z.infer<typeof NeedsYouAlertsSchema>;
export type AlertPart = keyof NeedsYouAlerts;

/** All on until you turn one off. */
export const ALERTS_ON: NeedsYouAlerts = { lantern: true, pixel: true, jumpKey: true, tabCount: true };

/** The switches on your card, in order. One table, so a fifth part is one new row (Open/Closed). */
export const ALERT_PARTS: readonly { readonly part: AlertPart; readonly label: string }[] = [
  { part: "lantern", label: "Lantern over the desk" },
  { part: "pixel", label: "Pixel comes to tell you" },
  { part: "jumpKey", label: "N jumps to the next" },
  { part: "tabCount", label: "Count in the tab" },
];

/** The switches, or undefined for anything that is not exactly four true/false values. */
export function parseAlerts(value: unknown): NeedsYouAlerts | undefined {
  const parsed = NeedsYouAlertsSchema.safeParse(value);
  return parsed.success ? parsed.data : undefined;
}
