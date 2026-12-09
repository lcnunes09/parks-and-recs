import { describe, expect, it } from "vitest";
import { fakeSystem, type FakeOptions } from "../test-support/fake-setup-system.ts";
import { officeSettingsStep } from "./office-settings.ts";
import type { SetupContext } from "./setup-system.ts";

const ENV = "/home/me/.parks-and-recs/office.env";
const READ_KEY = "r".repeat(43);
const COMPUTER_KEY = "c".repeat(43);
const FUN_KEY = `sk-ant-${"f".repeat(40)}`;
const COMPLETE = [
  `OFFICE_TOKEN=${"t".repeat(43)}`,
  "OFFICE_RELAY_URL=https://relay.example.dev",
  `OFFICE_RELAY_READ_KEY=${READ_KEY}`,
  `OFFICE_RELAY_COMPUTER_KEY=${COMPUTER_KEY}`,
  `ANTHROPIC_API_KEY=${FUN_KEY}`,
  "OFFICE_DEVICE=Home-PC",
  "",
].join("\n");

async function setUp(options: FakeOptions, askSkipped = false) {
  const fake = fakeSystem(options);
  const context: SetupContext = { system: fake.system, askSkipped, settingsChanged: false };
  const results = await officeSettingsStep.run(context);
  const status = (name: string) => results.find((result) => result.name === name)?.status;
  return { ...fake, context, results, status, env: () => fake.files.get(ENV) ?? "" };
}

describe("office settings", () => {
  it("on a new computer: makes the office key, asks for the rest, and keeps the file private", async () => {
    const run = await setUp({
      answers: ["https://relay.example.dev/", ""],
      hidden: [READ_KEY, COMPUTER_KEY, FUN_KEY],
    });

    expect(run.env()).toBe(
      [
        `OFFICE_TOKEN=${"k".repeat(43)}`,
        "OFFICE_RELAY_URL=https://relay.example.dev",
        `OFFICE_RELAY_READ_KEY=${READ_KEY}`,
        `OFFICE_RELAY_COMPUTER_KEY=${COMPUTER_KEY}`,
        `ANTHROPIC_API_KEY=${FUN_KEY}`,
        "OFFICE_DEVICE=home-pc",
        "",
      ].join("\n"),
    );
    expect(run.modes.get(ENV)).toBe(0o600);
    expect(run.status("Office key")).toBe("done");
    expect(run.status("Read key")).toBe("done");
    expect(run.status("Computer name")).toBe("done");
    expect(run.context.settingsChanged).toBe(true);
    expect(run.shown).toContain("Read key: saved");
  });

  it("never shows, repeats or reports a pasted key", async () => {
    const run = await setUp({
      answers: ["https://relay.example.dev", ""],
      hidden: [READ_KEY, COMPUTER_KEY, FUN_KEY],
    });
    const everything = [...run.shown, ...run.questions, JSON.stringify(run.results)].join("\n");

    for (const key of [READ_KEY, COMPUTER_KEY, FUN_KEY]) expect(everything).not.toContain(key);
  });

  it("asks nothing and changes nothing when every setting is already there", async () => {
    const run = await setUp({ files: { [ENV]: COMPLETE } });

    expect(run.questions).toEqual([]);
    expect(run.env()).toBe(COMPLETE);
    expect(run.results.every((result) => result.status === "already")).toBe(true);
    expect(run.context.settingsChanged).toBe(false);
  });

  it("explains each key before asking: what it is, what it's for, where to find it, and what skipping does", async () => {
    const run = await setUp({
      answers: ["https://relay.example.dev", ""],
      hidden: [READ_KEY, COMPUTER_KEY, FUN_KEY],
    });
    const said = run.shown.join("\n");

    expect(said).toContain("Read key: the relay's READ_KEY");
    expect(said).toContain("Computer key: the relay's COMPUTER_KEY");
    expect(said).toContain("Fun-budget key: an Anthropic API key (starts with sk-ant-)");
    expect(said).toContain("a workspace in your Claude Console that has a monthly spend limit");
    expect(said).not.toContain("Parks & Recs fun");
    expect(said).toContain("not your Claude Max sign-in");
    expect(said).toContain("Only ONE computer needs it");
    expect(run.shown.filter((line) => line.startsWith("  Skip it:"))).toHaveLength(4);
    expect(run.questions).toEqual([
      "Relay address (https://…), or Enter to skip: ",
      "Paste the read key (nothing will show), or Enter to skip: ",
      "Paste the computer key, type new to make one (nothing will show), or Enter to skip: ",
      "Paste the fun-budget key (nothing will show), or Enter to skip: ",
      "Computer name [home-pc]: ",
    ]);
  });

  it("says plainly when a setting is already saved, and asks nothing about it", async () => {
    const run = await setUp({ files: { [ENV]: COMPLETE } });

    expect(run.shown).toEqual([
      "Relay address: saved, nothing to do",
      "Read key: saved, nothing to do",
      "Computer key: saved, nothing to do",
      "Fun-budget key: saved, nothing to do",
    ]);
  });

  it("asks only for what is missing, and keeps the keys you have", async () => {
    const half = `OFFICE_TOKEN=${"t".repeat(43)}\nOFFICE_RELAY_URL=https://relay.example.dev\nOFFICE_RELAY_READ_KEY=${READ_KEY}\n`;
    const run = await setUp({ files: { [ENV]: half }, answers: [""], hidden: [COMPUTER_KEY, ""] });

    expect(run.questions).toEqual([
      expect.stringContaining("computer key"),
      expect.stringContaining("fun-budget key"),
      expect.stringContaining("Computer name [home-pc]"),
    ]);
    expect(run.env().startsWith(half)).toBe(true);
    expect(run.status("Read key")).toBe("already");
  });

  it("makes a settings file readable by others private again", async () => {
    const fake = fakeSystem({ files: { [ENV]: COMPLETE } });
    fake.modes.set(ENV, 0o644);
    const results = await officeSettingsStep.run({
      system: fake.system,
      askSkipped: false,
      settingsChanged: false,
    });

    expect(fake.modes.get(ENV)).toBe(0o600);
    expect(results).toContainEqual({
      name: "Settings file",
      status: "done",
      note: "now readable only by you",
    });
  });

  it("says a key looks incomplete and asks again, without showing it", async () => {
    const run = await setUp({
      files: { [ENV]: `OFFICE_TOKEN=${"t".repeat(43)}\nOFFICE_RELAY_URL=https://relay.example.dev\n` },
      hidden: ["short-key", READ_KEY, "", ""],
      answers: [""],
    });

    expect(run.shown).toContain("That key looks incomplete. Paste the whole key, or press Enter to skip.");
    expect(run.shown.join("\n")).not.toContain("short-key");
    expect(run.env()).toContain(`OFFICE_RELAY_READ_KEY=${READ_KEY}`);
  });

  it("skips a key on Enter, remembers it, and does not ask again", async () => {
    const files = { [ENV]: `OFFICE_TOKEN=${"t".repeat(43)}\nOFFICE_DEVICE=Home-PC\n` };
    const first = await setUp({ files, answers: [""], hidden: [""] });

    expect(first.status("Relay address")).toBe("skipped");
    expect(first.shown).toContain(
      "Relay address: not saved (skipped). To add it later: bash scripts/setup.sh --ask-skipped",
    );
    expect(first.status("Fun-budget key")).toBe("skipped");
    expect(first.status("Read key")).toBeUndefined();

    const second = await setUp({ files: { [ENV]: first.env() } });
    expect(second.questions).toEqual([]);
    expect(second.status("Fun-budget key")).toBe("skipped");
  });

  it("asks again for skipped keys when you ask it to", async () => {
    const env = `OFFICE_TOKEN=${"t".repeat(43)}\nOFFICE_DEVICE=Home-PC\n# setup: skipped OFFICE_RELAY_URL\n# setup: skipped ANTHROPIC_API_KEY\n`;
    const run = await setUp({ files: { [ENV]: env }, answers: [""], hidden: [FUN_KEY] }, true);

    expect(run.status("Fun-budget key")).toBe("done");
    expect(run.env()).toContain(`ANTHROPIC_API_KEY=${FUN_KEY}`);
  });

  it("refuses a relay address that is not https, and a computer name the office can't use", async () => {
    const run = await setUp({
      files: { [ENV]: `OFFICE_TOKEN=${"t".repeat(43)}\n# setup: skipped ANTHROPIC_API_KEY\n` },
      answers: ["http://relay.example.dev", "", "My PC!", "Desk PC"],
    });

    expect(run.shown).toContain("The relay address starts with https://. Try again, or press Enter to skip.");
    expect(run.shown).toContain(
      "Names may have letters, numbers, spaces and dashes, up to 24 characters, such as Home-PC or Desk PC.",
    );
    expect(run.env()).toContain("OFFICE_DEVICE=Desk PC");
    expect(run.env()).not.toContain("http://");
  });

  describe("making the computer key on the first computer to share", () => {
    const RELAY_ONLY = `OFFICE_TOKEN=${"t".repeat(43)}\nOFFICE_RELAY_URL=https://relay.example.dev\nOFFICE_RELAY_READ_KEY=${READ_KEY}\nOFFICE_DEVICE=Home-PC\n# setup: skipped ANTHROPIC_API_KEY\n`;
    const NEW_KEY = "k".repeat(43);
    const PUT = "npx wrangler secret put COMPUTER_KEY";

    it("offers it at the computer key prompt", async () => {
      const run = await setUp({ files: { [ENV]: RELAY_ONLY }, hidden: [""] });
      expect(run.questions).toEqual([
        "Paste the computer key, type new to make one (nothing will show), or Enter to skip: ",
      ]);
    });

    it("after you confirm: gives the key to the relay on stdin, shows it once, then saves it", async () => {
      const run = await setUp({ files: { [ENV]: RELAY_ONLY }, hidden: ["new"], answers: ["y"] });

      const put = run.commands.findIndex((line) => line.join(" ") === PUT);
      expect(put).toBeGreaterThan(-1);
      expect(run.inputs.at(put)).toBe(NEW_KEY);
      expect(run.commands.flat().join(" ")).not.toContain(NEW_KEY);
      expect(run.shown.filter((line) => line.includes(NEW_KEY))).toHaveLength(1);
      expect(run.shown.join("\n")).toContain('"Parks & Recs relay computer key"');
      expect(run.env()).toContain(`OFFICE_RELAY_COMPUTER_KEY=${NEW_KEY}`);
      expect(run.results).toContainEqual({
        name: "Computer key",
        status: "done",
        note: "made here and given to the relay",
      });
      expect(JSON.stringify(run.results)).not.toContain(NEW_KEY);
    });

    it("signs in to Cloudflare first when wrangler isn't signed in", async () => {
      const run = await setUp({
        files: { [ENV]: RELAY_ONLY },
        hidden: ["new"],
        answers: ["y"],
        commands: {
          "npx wrangler whoami": {
            code: 0,
            output: "You are not authenticated. Please run `wrangler login`.",
          },
        },
      });
      const lines = run.commands.map((line) => line.join(" "));
      expect(lines.indexOf("npx wrangler login")).toBeGreaterThan(-1);
      expect(lines.indexOf("npx wrangler login")).toBeLessThan(lines.indexOf(PUT));
    });

    it("changing your mind changes nothing and asks again", async () => {
      const run = await setUp({ files: { [ENV]: RELAY_ONLY }, hidden: ["new", ""], answers: ["n"] });

      expect(run.commands.map((line) => line.join(" "))).not.toContain(PUT);
      expect(run.questions.filter((question) => question.startsWith("Paste the computer key"))).toHaveLength(
        2,
      );
      expect(run.status("Computer key")).toBe("skipped");
    });

    it("when the relay doesn't take it: saves nothing and says it needs you", async () => {
      const run = await setUp({
        files: { [ENV]: RELAY_ONLY },
        hidden: ["new"],
        answers: ["y"],
        commands: { [PUT]: { code: 1 } },
      });

      expect(run.env()).not.toContain("OFFICE_RELAY_COMPUTER_KEY");
      expect(run.shown.join("\n")).not.toContain(NEW_KEY);
      expect(run.results).toContainEqual({
        name: "Computer key",
        status: "needs_you",
        note: "the relay didn't take a new key; see docs/cloud-crew.md, Share between your computers",
      });
    });
  });
});
