import { describe, expect, it } from "vitest";
import { cloudSetupLine } from "./cloud-setup-line.ts";

const HASH = "1d098e4d2c11d03c2ecc4bf00170a1c81129a8c2027d494ad18773bcdf3a3261";
const RELAY = "https://parks-and-recs-relay.example.workers.dev";

describe("cloudSetupLine", () => {
  it("writes the relay's address into the line, because a cloud computer's setup script does not see the environment's variables", () => {
    const line = cloudSetupLine(RELAY, HASH);

    expect(line).toContain(`"${RELAY}/reporter/${HASH}"`);
    expect(line).not.toContain("$OFFICE_RELAY_URL");
  });

  it("still pins the checksum, installs only when it matches, and never fails the setup script", () => {
    const line = cloudSetupLine(RELAY, HASH);

    expect(line).toContain(`echo "${HASH}  /tmp/parks-reporter.mjs" | sha256sum -c -`);
    expect(line).toContain("node /tmp/parks-reporter.mjs install");
    expect(line.endsWith("|| true")).toBe(true);
  });

  it("drops a trailing slash from the address", () => {
    expect(cloudSetupLine(`${RELAY}/`, HASH)).toContain(`"${RELAY}/reporter/`);
  });

  it("carries no key: the cloud computer's network secret adds it", () => {
    expect(cloudSetupLine(RELAY, HASH)).not.toMatch(/authorization|bearer|key/i);
  });

  it.each([
    ["not https", "http://relay.example.workers.dev"],
    ["has a quote", 'https://relay.example.workers.dev/"; rm -rf ~; "'],
    ["has a space", "https://relay.example.workers.dev/ x"],
    ["has a dollar sign", "https://relay.example.workers.dev/$HOME"],
    ["has a backtick", "https://relay.example.workers.dev/`id`"],
    ["is empty", ""],
  ])("refuses an address that %s, since the line is pasted into a shell", (_why, address) => {
    expect(() => cloudSetupLine(address, HASH)).toThrow(/relay address/i);
  });

  it("refuses a checksum that is not 64 hex digits", () => {
    expect(() => cloudSetupLine(RELAY, "abc")).toThrow(/checksum/i);
  });
});
