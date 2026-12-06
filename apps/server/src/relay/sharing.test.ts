import { describe, expect, it } from "vitest";
import { machineName, sharingSettings } from "./sharing.ts";

const COMPUTER = "c".repeat(43);
const env = (extra: string) => `OFFICE_TOKEN=x\nOFFICE_RELAY_URL=https://relay.example\n${extra}`;

describe("machineName", () => {
  it.each([
    ["Home-PC", "Home-PC"],
    ["home-pc.local", "home-pc"],
    ["DESKTOP-7Q2ABC", "DESKTOP-7Q2ABC"],
    ["my_box!", "mybox"],
    ["a-really-long-computer-name-indeed", "a-really-long-computer-n"],
    ["--", "This computer"],
  ])("%s is shown as %s", (hostname, shown) => {
    expect(machineName(hostname)).toBe(shown);
  });
});

describe("sharingSettings", () => {
  it("names the computer after the machine by default (Home-PC)", () => {
    expect(
      sharingSettings(env(`OFFICE_RELAY_COMPUTER_KEY=${COMPUTER}\nOFFICE_INSTALL_ID=inst_abc\n`), "Home-PC"),
    ).toEqual({
      sharing: { computerKey: COMPUTER, device: "Home-PC", installId: "inst_abc" },
    });
  });

  it("uses OFFICE_DEVICE when you chose a name", () => {
    const text = env(
      `OFFICE_RELAY_COMPUTER_KEY=${COMPUTER}\nOFFICE_INSTALL_ID=inst_abc\nOFFICE_DEVICE=Desk PC\n`,
    );
    expect(sharingSettings(text, "Home-PC").sharing?.device).toBe("Desk PC");
  });

  it("Sharing not set up: no computer key means this office works on its own, and says nothing", () => {
    expect(sharingSettings(env(""), "Home-PC")).toEqual({});
  });

  it.each([
    [
      "a short computer key",
      "OFFICE_RELAY_COMPUTER_KEY=short\nOFFICE_INSTALL_ID=inst_abc\n",
      "OFFICE_RELAY_COMPUTER_KEY",
    ],
    ["no install id", `OFFICE_RELAY_COMPUTER_KEY=${COMPUTER}\n`, "OFFICE_INSTALL_ID"],
    [
      "a bad name",
      `OFFICE_RELAY_COMPUTER_KEY=${COMPUTER}\nOFFICE_INSTALL_ID=inst_abc\nOFFICE_DEVICE=Desk;PC\n`,
      "OFFICE_DEVICE",
    ],
  ])("stays off with %s, and says which setting to fix", (_why, extra, setting) => {
    const result = sharingSettings(env(extra), "Home-PC");
    expect(result.sharing).toBeUndefined();
    expect(result.problem).toContain(setting);
  });
});
