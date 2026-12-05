import { describe, expect, it } from "vitest";
import { officeVersion } from "./office-version.ts";

describe("officeVersion", () => {
  it("is the release the updater installed, read from its folder name", () => {
    expect(officeVersion("/home/sam/.parks-and-recs/versions/v0.7.0/")).toBe("v0.7.0");
    expect(officeVersion("C:\\office\\versions\\v1.12.3")).toBe("v1.12.3");
  });

  it('is "dev" when the office runs from a clone of the code', () => {
    expect(officeVersion("/home/sam/dev/parks-and-recs/")).toBe("dev");
    expect(officeVersion("/versions/v1.2")).toBe("dev");
  });
});
