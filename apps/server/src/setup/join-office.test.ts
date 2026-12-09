import { formatOfficeCode } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { sealKeys } from "../join/seal.ts";
import { fakeSystem, type FakeOptions } from "../test-support/fake-setup-system.ts";
import { askForCode, checkPendingJoin, PENDING_FILE } from "./join-office.ts";

const HOME = "/home/me/.parks-and-recs";
const PENDING = `${HOME}/${PENDING_FILE}`;
const RELAY = "https://relay.example.dev";
const JOIN_KEY = "j".repeat(43);
const CODE = formatOfficeCode({ relayUrl: RELAY, joinKey: JOIN_KEY });
const KEYS = { readKey: "r".repeat(43), computerKey: "c".repeat(43) };
const ID = "f".repeat(32);

type Relay = NonNullable<FakeOptions["relay"]>;

/** A relay that takes the knock and then answers as the test says. */
function relayThat(answerFor: (publicKey: string) => { status: string; sealed?: string } | number): Relay {
  let publicKey = "";
  return (request, sent) => {
    if (request === `POST ${RELAY}/join`) {
      if (sent.key !== JOIN_KEY) return { status: 401 };
      publicKey = String((JSON.parse(sent.body ?? "{}") as { publicKey?: string }).publicKey);
      return { status: 202 };
    }
    if (request === `GET ${RELAY}/join/${ID}`) {
      const answer = answerFor(publicKey);
      return typeof answer === "number" ? { status: answer } : { status: 200, text: JSON.stringify(answer) };
    }
    return undefined;
  };
}

describe("asking for the office code on a new computer", () => {
  it("starts its own office when you press Enter, and sends nothing anywhere", async () => {
    const fake = fakeSystem({ hidden: [""] });

    const outcome = await askForCode(fake.system, "Home-PC");

    expect(outcome).toEqual({ kind: "own" });
    expect(fake.requests).toEqual([]);
  });

  it("says plainly that a wrong code didn't work, saves nothing, sends nothing, and asks again", async () => {
    const fake = fakeSystem({ hidden: ["office1-nonsense-abcd", ""] });

    const outcome = await askForCode(fake.system, "Home-PC");

    expect(outcome).toEqual({ kind: "own" });
    expect(fake.shown.join("\n")).toContain("That code didn't work");
    expect(fake.shown.join("\n")).toContain("all of it was copied");
    expect(fake.requests).toEqual([]);
    expect(fake.files.has(PENDING)).toBe(false);
  });

  it("says the same words when the relay turns a well-formed code away (an old code)", async () => {
    const old = formatOfficeCode({ relayUrl: RELAY, joinKey: "o".repeat(43) });
    const fake = fakeSystem({ hidden: [old, ""], relay: relayThat(() => 404) });

    await askForCode(fake.system, "Home-PC");

    expect(fake.shown.join("\n")).toContain("That code didn't work");
    expect(fake.files.has(PENDING)).toBe(false);
  });

  it("asks to join, remembers the request in a private file, and says it is waiting for the owner", async () => {
    const fake = fakeSystem({
      hidden: [CODE],
      relay: relayThat((publicKey) => ({ status: "approved", sealed: sealKeys(KEYS, publicKey) })),
    });

    await askForCode(fake.system, "Work-PC");

    expect(fake.requests[0]).toBe(`POST ${RELAY}/join`);
    expect(fake.shown.join("\n")).toContain("Waiting for the office owner to approve");
    expect(fake.modes.get(PENDING)).toBe(0o600);
  });

  it("joins once the owner approves: the keys are opened and saved, and the request file is removed", async () => {
    const fake = fakeSystem({
      hidden: [CODE],
      relay: relayThat((publicKey) => ({ status: "approved", sealed: sealKeys(KEYS, publicKey) })),
    });

    const outcome = await askForCode(fake.system, "Work-PC");

    expect(outcome).toEqual({
      kind: "joined",
      settings: {
        OFFICE_RELAY_URL: RELAY,
        OFFICE_RELAY_READ_KEY: KEYS.readKey,
        OFFICE_RELAY_COMPUTER_KEY: KEYS.computerKey,
      },
    });
    expect(fake.files.has(PENDING)).toBe(false);
  });

  it("says the owner said no, and stays on its own office", async () => {
    const fake = fakeSystem({ hidden: [CODE], relay: relayThat(() => ({ status: "refused" })) });

    const outcome = await askForCode(fake.system, "Work-PC");

    expect(outcome).toEqual({ kind: "refused" });
    expect(fake.shown.join("\n")).toContain("said no");
    expect(fake.files.has(PENDING)).toBe(false);
  });

  it("when nobody answers in the wait, keeps the request and says how to look again later", async () => {
    const fake = fakeSystem({ hidden: [CODE], relay: relayThat(() => ({ status: "waiting" })) });

    const outcome = await askForCode(fake.system, "Work-PC");

    expect(outcome).toEqual({ kind: "waiting" });
    expect(fake.files.has(PENDING)).toBe(true);
    expect(fake.shown.join("\n")).toContain("scripts/setup.sh");
    expect(fake.slept()).toBeGreaterThan(0);
  });

  it("says nobody answered when the request has lapsed", async () => {
    const fake = fakeSystem({ hidden: [CODE], relay: relayThat(() => ({ status: "expired" })) });

    const outcome = await askForCode(fake.system, "Work-PC");

    expect(outcome).toEqual({ kind: "expired" });
    expect(fake.shown.join("\n")).toContain("nobody answered");
    expect(fake.files.has(PENDING)).toBe(false);
  });

  it("when the relay cannot be reached, says so, saves nothing and lets you start your own", async () => {
    const fake = fakeSystem({ hidden: [CODE] });

    const outcome = await askForCode(fake.system, "Work-PC");

    expect(outcome).toEqual({ kind: "own" });
    expect(fake.shown.join("\n")).toContain("could not reach");
    expect(fake.files.has(PENDING)).toBe(false);
  });

  it("never shows, repeats or reports the code, a key or the private key", async () => {
    const fake = fakeSystem({
      hidden: [CODE],
      relay: relayThat((publicKey) => ({ status: "approved", sealed: sealKeys(KEYS, publicKey) })),
    });

    await askForCode(fake.system, "Work-PC");
    const everything = [...fake.shown, ...fake.questions].join("\n");

    for (const secret of [CODE, JOIN_KEY, KEYS.readKey, KEYS.computerKey])
      expect(everything).not.toContain(secret);
  });
});

describe("a request that was left waiting", () => {
  it("is looked at once on the next run, and stays while the owner has not answered", async () => {
    const first = fakeSystem({ hidden: [CODE], relay: relayThat(() => ({ status: "waiting" })) });
    await askForCode(first.system, "Work-PC");
    const pending = first.files.get(PENDING) ?? "";
    const later = fakeSystem({
      files: { [PENDING]: pending },
      relay: (request) =>
        request === `GET ${RELAY}/join/${ID}`
          ? { status: 200, text: JSON.stringify({ status: "waiting" }) }
          : undefined,
    });

    expect(await checkPendingJoin(later.system)).toEqual({ kind: "waiting" });
    expect(later.files.has(PENDING)).toBe(true);
  });

  it("does nothing when there is no waiting request", async () => {
    expect(await checkPendingJoin(fakeSystem().system)).toBeUndefined();
  });
});
