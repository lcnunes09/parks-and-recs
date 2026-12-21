import { describe, expect, it } from "vitest";
import { isAllowedReason, plainReasonFrom, reasonLine } from "./reporter-reason.ts";

describe("reporter reasons", () => {
  it("passes the script's own sentences", () => {
    for (const text of [
      "This project needs npm 12.2.3 or later 12.x, but this computer has npm 10.9.9. Run this once.",
      "The libraries are not installed for this version of the project. Run this once.",
      "office.env needs OFFICE_RELAY_URL (https) and OFFICE_RELAY_COMPUTER_KEY. See docs/cloud-crew.md.",
      "The relay did not take the file (it answered 503).",
      "The relay did not take the signed note (it answered 401).",
      "The relay did not take the reporter.",
      "The reporter could not be built.",
      "The reporter could not be published.",
    ]) {
      expect(isAllowedReason(text)).toBe(true);
    }
  });

  it("refuses anything else, such as another program's output", () => {
    expect(isAllowedReason("TypeError: cannot read properties of undefined")).toBe(false);
    expect(isAllowedReason("Authorization: Bearer abc123")).toBe(false);
    expect(isAllowedReason("The relay did not take the file (it answered 503).\nsecret")).toBe(false);
  });

  it("marks a line the updater may show, and falls back to a generic sentence for unknown text", () => {
    expect(reasonLine("The relay did not take the reporter.")).toBe(
      "parks-reason: The relay did not take the reporter.",
    );
    expect(reasonLine("Bearer abc123")).toBe("parks-reason: The reporter could not be published.");
  });

  it("reads only a marked, allowed line from the script's error output", () => {
    const stderr = "noise\nparks-reason: The relay did not take the reporter.\nmore";
    expect(plainReasonFrom(stderr)).toBe("The relay did not take the reporter.");
    expect(plainReasonFrom("Bearer abc123")).toBeUndefined();
    expect(plainReasonFrom("parks-reason: Bearer abc123")).toBeUndefined();
    expect(plainReasonFrom("")).toBeUndefined();
  });
});
