import { describe, expect, it } from "vitest";
import { ALERTS_ON, ALERT_PARTS, parseAlerts } from "./alerts.ts";

describe("Needs you alert switches (spec: needs-you-alert, Turn each part off)", () => {
  it("are on until you turn them off", () => {
    expect(ALERTS_ON).toEqual({
      lantern: true,
      pixel: true,
      jumpKey: true,
      tabCount: true,
      chime: false,
      greenLamp: true,
      quietUntil: null,
    });
  });

  it("names the parts in the order your card lists them", () => {
    expect(ALERT_PARTS.map((part) => part.label)).toEqual([
      "Lantern over the desk",
      "Pixel comes to tell you",
      "N jumps to the next",
      "Count in the tab",
      "Chime when something new waits",
      "Green lamp for ready to merge",
    ]);
  });

  it("accepts the switches and the quiet time", () => {
    const all = { ...ALERTS_ON, lantern: false, chime: true, quietUntil: 1_700_000_000_000 };
    expect(parseAlerts(all)).toEqual(all);
  });

  it("reads a row saved before the chime and green lamp existed, with their defaults", () => {
    expect(parseAlerts({ lantern: false, pixel: true, jumpKey: true, tabCount: false })).toEqual({
      ...ALERTS_ON,
      lantern: false,
      tabCount: false,
    });
  });

  it.each([
    ["a missing old switch", { lantern: true, pixel: true, jumpKey: true }],
    ["a quiet time that is not a number", { ...ALERTS_ON, quietUntil: "later" }],
    ["a chime that is not true/false", { ...ALERTS_ON, chime: "on" }],
    ["an extra field", { ...ALERTS_ON, sound: true }],
    ["words instead of true/false", { ...ALERTS_ON, lantern: "off" }],
    ["nothing", undefined],
    ["text", "all off"],
  ])("refuses %s", (_name, value) => {
    expect(parseAlerts(value)).toBeUndefined();
  });
});
