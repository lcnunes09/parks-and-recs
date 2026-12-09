import { describe, expect, it } from "vitest";
import { formatOfficeCode, isJoinKey, parseOfficeCode, OFFICE_CODE_PREFIX } from "./office-code.ts";

const JOIN_KEY = "j".repeat(43);
const RELAY = "https://relay.example.dev";

describe("office code", () => {
  it("round-trips the relay address and the join key", () => {
    const code = formatOfficeCode({ relayUrl: RELAY, joinKey: JOIN_KEY });

    expect(code.startsWith(`${OFFICE_CODE_PREFIX}-`)).toBe(true);
    expect(parseOfficeCode(code)).toEqual({ ok: true, relayUrl: RELAY, joinKey: JOIN_KEY });
  });

  it("has no spaces or line breaks, so it can be copied and pasted whole", () => {
    expect(formatOfficeCode({ relayUrl: RELAY, joinKey: JOIN_KEY })).toMatch(/^\S+$/);
  });

  it("ignores spaces and line breaks around it, as pasting adds them", () => {
    const code = formatOfficeCode({ relayUrl: RELAY, joinKey: JOIN_KEY });

    expect(parseOfficeCode(`  ${code}\r\n`).ok).toBe(true);
  });

  it("catches a typo before anything goes over the network", () => {
    const code = formatOfficeCode({ relayUrl: RELAY, joinKey: JOIN_KEY });
    const middle = code.length - 10;
    const swapped = code.charAt(middle) === "A" ? "B" : "A";
    const typo = `${code.slice(0, middle)}${swapped}${code.slice(middle + 1)}`;

    expect(parseOfficeCode(typo).ok).toBe(false);
  });

  it("catches a code that was only partly copied", () => {
    const code = formatOfficeCode({ relayUrl: RELAY, joinKey: JOIN_KEY });

    expect(parseOfficeCode(code.slice(0, -8)).ok).toBe(false);
  });

  it.each(["", "hello", "office1-", "office1-abc-def", "office2-abcd-abcd"])("refuses %j", (text) => {
    expect(parseOfficeCode(text).ok).toBe(false);
  });

  it("never carries a relay address that is not https", () => {
    expect(() => formatOfficeCode({ relayUrl: "http://relay.example.dev", joinKey: JOIN_KEY })).toThrow();
  });

  it("knows a join key from anything else", () => {
    expect(isJoinKey(JOIN_KEY)).toBe(true);
    expect(isJoinKey("short")).toBe(false);
    expect(isJoinKey(`${JOIN_KEY} `)).toBe(false);
  });

  it("never says why a bad code is bad in a way that repeats it", () => {
    const result = parseOfficeCode("office1-secretsecretsecret-zzzz");

    expect(JSON.stringify(result)).not.toContain("secretsecret");
  });
});
