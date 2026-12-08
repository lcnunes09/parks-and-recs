import { describe, expect, it } from "vitest";
import { classifyPull } from "./pull-result.ts";

describe("classifyPull", () => {
  it.each([
    "fatal: Not possible to fast-forward, aborting.",
    "hint: You have divergent branches ... diverging branches can't be fast-forwarded",
    "fatal: cannot fast-forward your working tree",
  ])("sees %j as needing a combine, which needs you", (stderr) => {
    expect(classifyPull(Object.assign(new Error("Command failed"), { stderr }))).toBe("cannot_fast_forward");
  });

  it.each([
    new Error("Could not resolve host: github.com"),
    Object.assign(new Error("Command failed"), { stderr: "fatal: unable to access" }),
    "not an error at all",
    undefined,
  ])("sees any other failure as one that may pass", (error) => {
    expect(classifyPull(error)).toBe("failed");
  });
});
