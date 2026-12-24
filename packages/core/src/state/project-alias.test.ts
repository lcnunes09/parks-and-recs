import { describe, expect, it } from "vitest";
import { shownUnder } from "./project-alias.ts";

/*
 * "Show under": the owner can show one project under another project's name. The alias book maps a project key to the
 * key it is shown under. It resolves ONE step only, so a chain or a loop can never hide or lose a project.
 */
describe("shownUnder", () => {
  it("resolves one step to the project it is shown under", () => {
    expect(shownUnder("ng-cli", { "ng-cli": "next-game" })).toBe("next-game");
  });

  it("leaves a project with no choice alone", () => {
    expect(shownUnder("next-game", { "ng-cli": "next-game" })).toBe("next-game");
    expect(shownUnder("other", {})).toBe("other");
  });

  it("uses only the first step of a chain", () => {
    expect(shownUnder("a", { a: "b", b: "c" })).toBe("b");
  });

  it("ignores a loop and a project shown under itself", () => {
    expect(shownUnder("a", { a: "b", b: "a" })).toBe("a");
    expect(shownUnder("a", { a: "a" })).toBe("a");
  });

  it("ignores an alias to a project that is itself shown under another (it never joins a chain)", () => {
    expect(shownUnder("a", { a: "b", b: "c" })).toBe("b");
    expect(shownUnder("b", { a: "b", b: "c" })).toBe("c");
  });

  it("leaves unknown keys alone, even ones that look like object properties", () => {
    expect(shownUnder("constructor", {})).toBe("constructor");
    expect(shownUnder("__proto__", {})).toBe("__proto__");
  });
});
