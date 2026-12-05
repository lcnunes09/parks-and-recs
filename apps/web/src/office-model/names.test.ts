import { describe, expect, it } from "vitest";
import { cardRoleOf, nameOf, roleOf, type Named } from "./names.ts";

const leo: Named = { title: "Builder", member: { name: "Leo", title: "Builder", role: "Writes the code" } };
const noName: Named = { title: "Builder", member: { title: "Builder", role: "Writes the code" } };

describe("Agent names", () => {
  it("calls an agent by its personal name, with its job in small print", () => {
    expect(nameOf(leo)).toBe("Leo");
    expect(roleOf(leo)).toBe("Builder");
  });

  it("falls back to the job title when the roster gives no name, and does not say it twice", () => {
    expect(nameOf(noName)).toBe("Builder");
    expect(roleOf(noName)).toBeUndefined();
  });

  it("says who and what on the card: the job and what the agent does", () => {
    expect(cardRoleOf(leo)).toBe("Builder · Writes the code");
    expect(cardRoleOf(noName)).toBe("Writes the code");
    expect(cardRoleOf({ title: "Leo", member: { name: "Leo", title: "Builder" } })).toBe("Builder");
    expect(cardRoleOf({ title: "Sam", member: { title: "Sam" } })).toBeUndefined();
  });
});
