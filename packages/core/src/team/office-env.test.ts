import { describe, expect, it } from "vitest";
import { formatOfficeEnv, parseOfficeToken } from "./office-env.ts";

describe("office.env", () => {
  const token = "a".repeat(43);

  it("reads back what it writes", () => {
    expect(parseOfficeToken(formatOfficeEnv(token))).toBe(token);
  });

  it.each(["", "OFFICE_TOKEN=", "OFFICE_TOKEN=short", "OTHER=xyz"])("finds no key in %j", (text) => {
    expect(parseOfficeToken(text)).toBeUndefined();
  });
});
