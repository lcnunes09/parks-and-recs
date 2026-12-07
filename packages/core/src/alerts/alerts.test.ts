import { describe, expect, it } from "vitest";
import { ALERTS_ON, ALERT_PARTS, parseAlerts } from "./alerts.ts";

describe("Needs you alert switches (spec: needs-you-alert, Turn each part off)", () => {
  it("are all on until you turn them off", () => {
    expect(ALERTS_ON).toEqual({ lantern: true, pixel: true, jumpKey: true, tabCount: true });
  });

  it("names the four parts in the order your card lists them", () => {
    expect(ALERT_PARTS.map((part) => part.label)).toEqual([
      "Lantern over the desk",
      "Pixel comes to tell you",
      "N jumps to the next",
      "Count in the tab",
    ]);
  });

  it("accepts exactly four true/false switches", () => {
    expect(parseAlerts({ lantern: false, pixel: true, jumpKey: true, tabCount: false })).toEqual({
      lantern: false,
      pixel: true,
      jumpKey: true,
      tabCount: false,
    });
  });

  it.each([
    ["a missing switch", { lantern: true, pixel: true, jumpKey: true }],
    ["an extra field", { ...ALERTS_ON, sound: true }],
    ["words instead of true/false", { ...ALERTS_ON, lantern: "off" }],
    ["nothing", undefined],
    ["text", "all off"],
  ])("refuses %s", (_name, value) => {
    expect(parseAlerts(value)).toBeUndefined();
  });
});
