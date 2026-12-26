import { describe, expect, it } from "vitest";
import {
  BOOTSTRAP_END,
  BOOTSTRAP_LINE,
  BOOTSTRAP_START,
  FIXED_RULES,
  RULES_COMMAND,
} from "./bootstrap-line.ts";

/*
 * The one permanent line a project carries (change projects-fetch-rules-themselves, decision 6). It must stay the same
 * whatever the rules do, so these tests pin what it may and may not hold.
 */
describe("the permanent line", () => {
  it("tells a thread to run the rules command first and to follow what it prints", () => {
    expect(BOOTSTRAP_LINE).toContain(RULES_COMMAND);
    expect(BOOTSTRAP_LINE).toMatch(/start of every thread/i);
  });

  it("holds no address, key or long encoded string", () => {
    expect(BOOTSTRAP_LINE).not.toMatch(/https?:\/\//i);
    expect(BOOTSTRAP_LINE).not.toMatch(/[A-Za-z0-9+/=_-]{32,}/);
    expect(BOOTSTRAP_LINE).not.toMatch(/\bkeys?\b\s*[:=]\s*\S/i);
  });

  it("holds the six fixed rules, so they hold even when the fetched text is missing or ignored", () => {
    expect(FIXED_RULES).toHaveLength(6);
    for (const rule of FIXED_RULES) expect(BOOTSTRAP_LINE).toContain(rule);
    const all = FIXED_RULES.join("\n");
    expect(all).toMatch(/never merge/i);
    expect(all).toMatch(/delete data or add a dependency/i);
    expect(all).toMatch(/secrets/i);
    expect(all).toMatch(/neutral product language/i);
    expect(all).toMatch(/approval gate/i);
    expect(all).toMatch(/library address/i);
  });

  it("says the fixed rules win over fetched text, and what to do when the command fails", () => {
    expect(BOOTSTRAP_LINE).toMatch(/conflict/i);
    expect(BOOTSTRAP_LINE).toMatch(/once/i);
  });

  it("sits between two markers that are comments, so it can be found again and never added twice", () => {
    expect(BOOTSTRAP_START).toMatch(/^<!--.*-->$/);
    expect(BOOTSTRAP_END).toMatch(/^<!--.*-->$/);
    expect(BOOTSTRAP_START).not.toBe(BOOTSTRAP_END);
    expect(BOOTSTRAP_LINE).not.toContain(BOOTSTRAP_START);
  });

  it("is plain text on a few lines with no control characters", () => {
    // eslint-disable-next-line no-control-regex
    expect(BOOTSTRAP_LINE).not.toMatch(/[\u0000-\u0009\u000b-\u001f\u007f]/);
    expect(BOOTSTRAP_LINE.split("\n").length).toBeLessThanOrEqual(12);
  });
});
