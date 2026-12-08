import { formatOfficeCode } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { OfficeCodeCard, type OfficeCodeCardDeps } from "./office-code-card.ts";
import type { JoinDesk } from "./join-desk.ts";

const RELAY = "https://relay.example.dev";
const CODE = formatOfficeCode({ relayUrl: RELAY, joinKey: "j".repeat(43) });
const SHARING = `OFFICE_RELAY_URL=${RELAY}\nOFFICE_RELAY_READ_KEY=${"r".repeat(43)}\nOFFICE_RELAY_COMPUTER_KEY=${"c".repeat(43)}\n`;

function card(env: string, extra: Partial<OfficeCodeCardDeps> = {}) {
  const ran: string[] = [];
  const answered: string[] = [];
  const desk = {
    view: () => ({ approval: true, waiting: [{ id: "a".repeat(32), name: "Work-PC", at: 5 }], joined: [] }),
    setApproval: (on: boolean) => answered.push(`approval ${String(on)}`),
    approve: (id: string) => Promise.resolve(answered.push(`approve ${id}`) && ("ok" as const)),
    refuse: (id: string) => Promise.resolve(answered.push(`refuse ${id}`) && ("ok" as const)),
  } as unknown as JoinDesk;
  const port = new OfficeCodeCard({
    officeEnv: () => env,
    desk: () => desk,
    run: (what) => {
      ran.push(what);
      return Promise.resolve({ ok: true });
    },
    ...extra,
  });
  return { port, ran, answered };
}

describe("the Office code card's view", () => {
  it("says the office does not share when there is no relay, and how to turn sharing on", () => {
    expect(card("OFFICE_TOKEN=x\n").port.view().state).toBe("no-relay");
  });

  it("says a sharing office has no code of its own yet (a joined computer, or an older one)", () => {
    expect(card(SHARING).port.view().state).toBe("no-code");
  });

  it("says the code is ready, with who waits and the approval switch, and never the code itself", () => {
    const view = card(`${SHARING}OFFICE_CODE=${CODE}\n`).port.view();

    expect(view.state).toBe("ready");
    expect(view.approval).toBe(true);
    expect(view.waiting.map((r) => r.name)).toEqual(["Work-PC"]);
    expect(JSON.stringify(view)).not.toContain(CODE);
    expect(JSON.stringify(view)).not.toContain(RELAY);
  });

  it("starts with approval on, whatever the desk says is missing", () => {
    expect(card(`${SHARING}OFFICE_CODE=${CODE}\n`, { desk: () => undefined }).port.view().approval).toBe(
      true,
    );
  });
});

describe("revealing the code", () => {
  it("gives the code only when there is one", () => {
    expect(card(`${SHARING}OFFICE_CODE=${CODE}\n`).port.reveal()).toBe(CODE);
    expect(card(SHARING).port.reveal()).toBeUndefined();
    expect(card("").port.reveal()).toBeUndefined();
  });

  it("never gives a code that is not a code (a damaged settings line)", () => {
    expect(card(`${SHARING}OFFICE_CODE=office1-broken\n`).port.reveal()).toBeUndefined();
  });
});

describe("answering and replacing", () => {
  it("passes the owner's approve, refuse and switch to the desk", async () => {
    const { port, answered } = card(`${SHARING}OFFICE_CODE=${CODE}\n`);

    await port.answer("a".repeat(32), "approve");
    await port.answer("b".repeat(32), "refuse");
    port.setApproval(false);

    expect(answered).toEqual([`approve ${"a".repeat(32)}`, `refuse ${"b".repeat(32)}`, "approval false"]);
  });

  it("refuses to answer anyone when there is no desk (fails closed)", async () => {
    const { port } = card(`${SHARING}OFFICE_CODE=${CODE}\n`, { desk: () => undefined });

    expect(await port.answer("a".repeat(32), "approve")).toBe("not-found");
  });

  it("makes a new code or changes the keys by running the project's own command", async () => {
    const { port, ran } = card(`${SHARING}OFFICE_CODE=${CODE}\n`);

    expect(await port.make("new")).toEqual({ ok: true });
    expect(await port.make("change-keys")).toEqual({ ok: true });
    expect(ran).toEqual(["new", "change-keys"]);
  });

  it("says plainly when the command cannot run, and never repeats what it printed", async () => {
    const { port } = card(`${SHARING}OFFICE_CODE=${CODE}\n`, {
      run: () =>
        Promise.resolve({ ok: false, why: "Run in your project folder: npm run office:code -- new" }),
    });

    expect(await port.make("new")).toEqual({
      ok: false,
      why: "Run in your project folder: npm run office:code -- new",
    });
  });
});
