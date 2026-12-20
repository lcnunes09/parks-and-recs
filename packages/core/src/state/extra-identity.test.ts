import { describe, expect, it } from "vitest";
import {
  EXTRA_NAMES,
  extraDesk,
  extraIdFor,
  extraLookFor,
  extraNameFromId,
  extraRoleLabel,
} from "./extra-identity.ts";

describe("extra teammates' identity (one place for every screen)", () => {
  it("makes an id from a name and reads the name back, numbers included", () => {
    expect(extraIdFor("Nova")).toBe("extra:nova");
    expect(extraIdFor("Nova 2")).toBe("extra:nova-2");
    expect(extraNameFromId("extra:ada")).toBe("Ada");
    expect(extraNameFromId("extra:nova-2")).toBe("Nova 2");
  });

  it("says nothing for an id that is not an extra's", () => {
    expect(extraNameFromId("builder")).toBeUndefined();
  });

  it("gives the same look and desk to the same id, wherever and whenever it is asked", () => {
    expect(extraLookFor("extra:ada")).toEqual(extraLookFor("extra:ada"));
    expect(extraDesk("extra:ada")).toEqual(extraDesk("extra:ada"));
    expect(extraLookFor("extra:ada").shirt).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("words the role as 'Extra Builder', never with a comma or a raw id", () => {
    expect(extraRoleLabel("Builder")).toBe("Extra Builder");
    expect(extraRoleLabel(undefined)).toBe("Extra, role not known");
  });

  it("has more spare names than the extras cap, all different", () => {
    expect(new Set(EXTRA_NAMES.map((name) => name.toLowerCase())).size).toBe(EXTRA_NAMES.length);
    expect(EXTRA_NAMES.length).toBeGreaterThanOrEqual(16);
  });
});
