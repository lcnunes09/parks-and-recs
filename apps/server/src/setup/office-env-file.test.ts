import { describe, expect, it } from "vitest";
import { isSkipped, withSetting, withSkip } from "./office-env-file.ts";

const existing = "OFFICE_TOKEN=abc\nOFFICE_RELAY_URL=https://relay.example\n";

describe("office.env editing", () => {
  it("adds a missing setting after the existing lines, leaving them byte for byte", () => {
    const next = withSetting(existing, "OFFICE_DEVICE", "Home-PC");
    expect(next.startsWith(existing)).toBe(true);
    expect(next).toBe(`${existing}OFFICE_DEVICE=Home-PC\n`);
  });

  it("adds the line break a hand-edited file forgot", () => {
    expect(withSetting("OFFICE_TOKEN=abc", "OFFICE_DEVICE", "Home-PC")).toBe(
      "OFFICE_TOKEN=abc\nOFFICE_DEVICE=Home-PC\n",
    );
  });

  it("never replaces a setting that is already there", () => {
    expect(withSetting(existing, "OFFICE_RELAY_URL", "https://other.example")).toBe(existing);
  });

  it("refuses a value that could add its own lines", () => {
    expect(() => withSetting(existing, "OFFICE_DEVICE", "a\nOFFICE_ANSWERS=on")).toThrow(/line break/);
  });

  it("remembers a skipped key as a comment the office ignores, once", () => {
    const once = withSkip(existing, "ANTHROPIC_API_KEY");
    expect(once).toBe(`${existing}# setup: skipped ANTHROPIC_API_KEY\n`);
    expect(withSkip(once, "ANTHROPIC_API_KEY")).toBe(once);
    expect(isSkipped(once, "ANTHROPIC_API_KEY")).toBe(true);
    expect(isSkipped(once, "OFFICE_RELAY_READ_KEY")).toBe(false);
  });
});
