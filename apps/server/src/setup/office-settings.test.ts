import { describe, expect, it } from "vitest";
import { formatOfficeCode } from "@parks-and-recs/core";
import { sealKeys } from "../join/seal.ts";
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

const OWN = [
  `OFFICE_TOKEN=${"t".repeat(43)}`,
  "OFFICE_DEVICE=Home-PC",
  "# setup: skipped OFFICE_CODE",
  "# setup: skipped OFFICE_RELAY_URL",
  "",
].join("\n");

async function setUp(options: FakeOptions, askSkipped = false) {
  const fake = fakeSystem(options);
  const context: SetupContext = { system: fake.system, askSkipped, settingsChanged: false };
  const results = await officeSettingsStep.run(context);
  const status = (name: string) => results.find((result) => result.name === name)?.status;
  return { ...fake, context, results, status, env: () => fake.files.get(ENV) ?? "" };
}

describe("office settings: joining with an office code", () => {
  const RELAY = "https://relay.example.dev";
  const CODE = formatOfficeCode({ relayUrl: RELAY, joinKey: "j".repeat(43) });
  const keys = { readKey: READ_KEY, computerKey: COMPUTER_KEY };
  const relayAnswering = (answer: (publicKey: string) => object) => {
    let publicKey = "";
    return (request: string, sent: { body: string | undefined }) => {
      if (request === `POST ${RELAY}/join`) {
        publicKey = String((JSON.parse(sent.body ?? "{}") as { publicKey?: string }).publicKey);
        return { status: 202 };
      }
      return request.startsWith(`GET ${RELAY}/join/`)
        ? { status: 200, text: JSON.stringify(answer(publicKey)) }
        : undefined;
    };
  };

  it("joins: the relay address and both keys are saved from the sealed answer, under the name you chose", async () => {
    const run = await setUp({
      answers: ["Work-PC"],
      hidden: [CODE, ""],
      relay: relayAnswering((publicKey) => ({ status: "approved", sealed: sealKeys(keys, publicKey) })),
    });

    expect(run.env()).toContain("OFFICE_DEVICE=Work-PC");
    expect(run.env()).toContain(`OFFICE_RELAY_URL=${RELAY}`);
    expect(run.env()).toContain(`OFFICE_RELAY_READ_KEY=${READ_KEY}`);
    expect(run.env()).toContain(`OFFICE_RELAY_COMPUTER_KEY=${COMPUTER_KEY}`);
    expect(run.env()).not.toContain(CODE);
    expect(run.status("Office code")).toBe("done");
    expect(run.status("Read key")).toBe("already");
  });

  it("waiting for the owner: saves nothing about the relay, says it needs you, and does not ask again", async () => {
    const run = await setUp({
      answers: ["Work-PC"],
      hidden: [CODE, ""],
      relay: relayAnswering(() => ({ status: "waiting" })),
    });

    expect(run.env()).not.toContain("OFFICE_RELAY_URL=");
    expect(run.status("Office code")).toBe("needs_you");
    expect(run.questions.filter((question) => question.startsWith("Office code"))).toHaveLength(1);
  });

  it("the owner said no: the computer stays on its own office and is not asked again", async () => {
    const run = await setUp({
      answers: ["Work-PC"],
      hidden: [CODE, ""],
      relay: relayAnswering(() => ({ status: "refused" })),
    });

    expect(run.env()).not.toContain("OFFICE_RELAY_URL=");
    expect(run.env()).toContain("# setup: skipped OFFICE_CODE");
    expect(run.status("Office code")).toBe("skipped");
  });
});

describe("office settings", () => {
  it("on a new computer: makes the office key, asks the name and the office code, and keeps the file private", async () => {
    const run = await setUp({ answers: [""], hidden: ["", FUN_KEY] });

    expect(run.env()).toBe(
      [
        `OFFICE_TOKEN=${"k".repeat(43)}`,
        "OFFICE_DEVICE=home-pc",
        "# setup: skipped OFFICE_CODE",
        "# setup: skipped OFFICE_RELAY_URL",
        `ANTHROPIC_API_KEY=${FUN_KEY}`,
        "",
      ].join("\n"),
    );
    expect(run.modes.get(ENV)).toBe(0o600);
    expect(run.status("Office key")).toBe("done");
    expect(run.status("Office code")).toBe("skipped");
    expect(run.status("Computer name")).toBe("done");
    expect(run.context.settingsChanged).toBe(true);
    expect(run.questions.join("\n")).not.toMatch(/relay/i);
  });

  it("on the first computer to share: --ask-skipped asks for the relay address and its keys", async () => {
    const run = await setUp(
      {
        files: { [ENV]: OWN },
        answers: ["https://relay.example.dev/"],
        hidden: ["", READ_KEY, COMPUTER_KEY, FUN_KEY],
      },
      true,
    );

    expect(run.env()).toContain("OFFICE_RELAY_URL=https://relay.example.dev\n");
    expect(run.env()).toContain(`OFFICE_RELAY_READ_KEY=${READ_KEY}`);
    expect(run.env()).toContain(`OFFICE_RELAY_COMPUTER_KEY=${COMPUTER_KEY}`);
    expect(run.status("Read key")).toBe("done");
    expect(run.shown).toContain("Read key: saved");
  });

  it("never shows, repeats or reports a pasted key", async () => {
    const run = await setUp(
      {
        files: { [ENV]: OWN },
        answers: ["https://relay.example.dev"],
        hidden: ["", READ_KEY, COMPUTER_KEY, FUN_KEY],
      },
      true,
    );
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
    const run = await setUp(
      {
        files: { [ENV]: OWN },
        answers: ["https://relay.example.dev"],
        hidden: ["", READ_KEY, COMPUTER_KEY, FUN_KEY],
      },
      true,
    );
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
      "Office code (nothing will show), or Enter to start your own: ",
      "Relay address (https://…), or Enter to skip: ",
      "Paste the read key (nothing will show), or Enter to skip: ",
      "Paste the computer key, type new to make one (nothing will show), or Enter to skip: ",
      "Paste the fun-budget key (nothing will show), or Enter to skip: ",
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
      expect.stringContaining("Computer name [home-pc]"),
      expect.stringContaining("computer key"),
      expect.stringContaining("fun-budget key"),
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
    const first = await setUp({ files, hidden: ["", ""] });

    expect(first.status("Office code")).toBe("skipped");
    expect(first.status("Relay address")).toBe("skipped");
    expect(first.status("Fun-budget key")).toBe("skipped");
    expect(first.status("Read key")).toBeUndefined();

    const second = await setUp({ files: { [ENV]: first.env() } });
    expect(second.questions).toEqual([]);
    expect(second.status("Office code")).toBe("skipped");
    expect(second.status("Fun-budget key")).toBe("skipped");
  });

  it("asks again for skipped keys when you ask it to", async () => {
    const env = `OFFICE_TOKEN=${"t".repeat(43)}\nOFFICE_DEVICE=Home-PC\n# setup: skipped OFFICE_RELAY_URL\n# setup: skipped ANTHROPIC_API_KEY\n`;
    const run = await setUp({ files: { [ENV]: env }, answers: [""], hidden: ["", FUN_KEY] }, true);

    expect(run.status("Fun-budget key")).toBe("done");
    expect(run.env()).toContain(`ANTHROPIC_API_KEY=${FUN_KEY}`);
  });

  it("refuses a relay address that is not https, and a computer name the office can't use", async () => {
    const run = await setUp(
      {
        files: {
          [ENV]: `OFFICE_TOKEN=${"t".repeat(43)}\n# setup: skipped OFFICE_CODE\n# setup: skipped OFFICE_RELAY_URL\n# setup: skipped ANTHROPIC_API_KEY\n`,
        },
        answers: ["My PC!", "Desk PC", "http://relay.example.dev", ""],
        hidden: ["", ""],
      },
      true,
    );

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

    it("turning sharing on also makes the office code, and the code is never shown", async () => {
      const run = await setUp({ files: { [ENV]: RELAY_ONLY }, hidden: ["new"], answers: ["y", ""] });

      expect(run.commands.map((line) => line.join(" "))).toContain("npx wrangler secret put JOIN_KEY");
      const code = /^OFFICE_CODE=(\S+)$/m.exec(run.env())?.[1] ?? "";
      expect(code).toMatch(/^office1-/);
      expect(run.shown.join("\n")).not.toContain(code);
      expect(run.status("Office code made")).toBe("done");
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
