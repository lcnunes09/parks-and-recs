import { parseOfficeCode } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { fakeSystem } from "../test-support/fake-setup-system.ts";
import { changeKeys, makeOfficeCode } from "./make-office-code.ts";

const ENV = "/home/me/.parks-and-recs/office.env";
const RELAY = "https://relay.example.dev";
const SHARING = [
  `OFFICE_TOKEN=${"t".repeat(43)}`,
  `OFFICE_RELAY_URL=${RELAY}`,
  `OFFICE_RELAY_READ_KEY=${"r".repeat(43)}`,
  `OFFICE_RELAY_COMPUTER_KEY=${"c".repeat(43)}`,
  "OFFICE_DEVICE=Home-PC",
  "",
].join("\n");
const KEY = "k".repeat(43);
const put = (name: string) => `npx wrangler secret put ${name}`;

describe("making the office code", () => {
  it("gives the join key to the relay on stdin, saves the code privately, and parses back to the relay and key", async () => {
    const fake = fakeSystem({ files: { [ENV]: SHARING } });

    const outcome = await makeOfficeCode(fake.system);

    expect(outcome).toEqual({ ok: true });
    const index = fake.commands.findIndex((line) => line.join(" ") === put("JOIN_KEY"));
    expect(index).toBeGreaterThan(-1);
    expect(fake.inputs.at(index)).toBe(KEY);
    expect(fake.commands.flat().join(" ")).not.toContain(KEY);
    const saved = /^OFFICE_CODE=(\S+)$/m.exec(fake.files.get(ENV) ?? "")?.[1] ?? "";
    expect(parseOfficeCode(saved)).toEqual({ ok: true, relayUrl: RELAY, joinKey: KEY });
    expect(fake.modes.get(ENV)).toBe(0o600);
  });

  it("never shows or reports the code or the join key", async () => {
    const fake = fakeSystem({ files: { [ENV]: SHARING } });

    await makeOfficeCode(fake.system);
    const saved = /^OFFICE_CODE=(\S+)$/m.exec(fake.files.get(ENV) ?? "")?.[1] ?? "";

    for (const secret of [saved, KEY]) expect(fake.shown.join("\n")).not.toContain(secret);
  });

  it("does nothing when the office does not share (no relay)", async () => {
    const fake = fakeSystem({ files: { [ENV]: `OFFICE_TOKEN=${"t".repeat(43)}\n` } });

    expect(await makeOfficeCode(fake.system)).toEqual({ ok: false, why: "this office has no relay yet" });
    expect(fake.commands).toEqual([]);
  });

  it("when the relay doesn't take the join key: saves no code and says so", async () => {
    const fake = fakeSystem({ files: { [ENV]: SHARING }, commands: { [put("JOIN_KEY")]: { code: 1 } } });

    const outcome = await makeOfficeCode(fake.system);

    expect(outcome.ok).toBe(false);
    expect(fake.files.get(ENV)).toBe(SHARING);
  });

  it("signs in to Cloudflare first when wrangler isn't signed in", async () => {
    const fake = fakeSystem({
      files: { [ENV]: SHARING },
      commands: { "npx wrangler whoami": { code: 0, output: "You are not authenticated." } },
    });

    await makeOfficeCode(fake.system);
    const lines = fake.commands.map((line) => line.join(" "));

    expect(lines.indexOf("npx wrangler login")).toBeGreaterThan(-1);
    expect(lines.indexOf("npx wrangler login")).toBeLessThan(lines.indexOf(put("JOIN_KEY")));
  });

  it("a new code replaces the old one at once: new join key at the relay, same working keys", async () => {
    const old = `${SHARING}OFFICE_CODE=office1-old\n`;
    const fake = fakeSystem({ files: { [ENV]: old } });

    await makeOfficeCode(fake.system);

    expect(fake.files.get(ENV)).not.toContain("office1-old");
    expect(fake.files.get(ENV)).toContain(`OFFICE_RELAY_READ_KEY=${"r".repeat(43)}`);
    expect(fake.files.get(ENV)?.match(/OFFICE_CODE=/g)).toHaveLength(1);
  });
});

describe("changing the keys", () => {
  it("puts new read, computer and join keys at the relay and keeps this computer working with them", async () => {
    const fake = fakeSystem({ files: { [ENV]: `${SHARING}OFFICE_CODE=office1-old\n` } });

    const outcome = await changeKeys(fake.system);

    expect(outcome).toEqual({ ok: true });
    const lines = fake.commands.map((line) => line.join(" "));
    for (const name of ["READ_KEY", "COMPUTER_KEY", "JOIN_KEY"]) expect(lines).toContain(put(name));
    const env = fake.files.get(ENV) ?? "";
    expect(env).toContain(`OFFICE_RELAY_READ_KEY=${KEY}`);
    expect(env).toContain(`OFFICE_RELAY_COMPUTER_KEY=${KEY}`);
    expect(env).not.toContain("office1-old");
    expect(fake.shown.join("\n")).not.toContain(KEY);
  });

  it("changes nothing here when the relay doesn't take the first key", async () => {
    const fake = fakeSystem({ files: { [ENV]: SHARING }, commands: { [put("COMPUTER_KEY")]: { code: 1 } } });

    const outcome = await changeKeys(fake.system);

    expect(outcome.ok).toBe(false);
    expect(fake.files.get(ENV)).toBe(SHARING);
  });

  it("keeps in step with the relay when a later key is refused: the key it took is saved here", async () => {
    const fake = fakeSystem({ files: { [ENV]: SHARING }, commands: { [put("READ_KEY")]: { code: 1 } } });

    const outcome = await changeKeys(fake.system);

    expect(outcome.ok).toBe(false);
    expect(fake.files.get(ENV)).toContain(`OFFICE_RELAY_COMPUTER_KEY=${KEY}`);
    expect(fake.files.get(ENV)).toContain(`OFFICE_RELAY_READ_KEY=${"r".repeat(43)}`);
  });
});
