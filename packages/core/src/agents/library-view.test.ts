import { describe, expect, it } from "vitest";
import { AGENT_SLUG } from "./definition.ts";
import { slugOfName } from "./library-view.ts";

describe("the address word of a new agent's name", () => {
  it("makes lower-case words joined by single dashes", () => {
    expect(slugOfName("iOS builder")).toBe("ios-builder");
    expect(slugOfName("  Data -- Analyst!  ")).toBe("data-analyst");
    expect(slugOfName("Café helper")).toBe("cafe-helper");
  });

  it("gives nothing when no letter or digit is left, and never a slug the library refuses", () => {
    expect(slugOfName("!!! ???")).toBeUndefined();
    expect(slugOfName("")).toBeUndefined();
    const long = slugOfName("a".repeat(100) + " b");
    expect(long?.length).toBeLessThanOrEqual(40);
    expect(AGENT_SLUG.test(slugOfName("Reviewer 2") ?? "")).toBe(true);
  });

  it("does not end on a dash when the cut falls inside a separator", () => {
    expect(slugOfName("a".repeat(39) + " b")).toBe("a".repeat(39));
  });
});
