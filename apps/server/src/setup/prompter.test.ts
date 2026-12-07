import { EventEmitter } from "node:events";
import { describe, expect, it } from "vitest";
import { Prompter } from "./prompter.ts";

function terminal(isTTY = true) {
  const emitter = new EventEmitter();
  const rawModes: boolean[] = [];
  const written: string[] = [];
  const input = Object.assign(emitter, {
    isTTY,
    setRawMode: (on: boolean) => rawModes.push(on),
    resume: () => undefined,
    pause: () => undefined,
  });
  const prompter = new Prompter(input, { write: (text: string) => written.push(text) });
  const type = (text: string) => emitter.emit("data", Buffer.from(text));
  return { prompter, rawModes, written, type, emitter };
}

describe("Prompter", () => {
  it("returns a pasted key without ever writing it, and puts the terminal back", async () => {
    const t = terminal();
    const answer = t.prompter.ask("Read key: ", { hidden: true });
    t.type("\u001b[200~secret-value\u001b[201~");
    t.type("\r");

    expect(await answer).toBe("secret-value");
    expect(t.written.join("")).toBe("Read key: \n");
    expect(t.rawModes).toEqual([true, false]);
    expect(t.emitter.listenerCount("data")).toBe(0);
  });

  it("leaves echo on for a visible question", async () => {
    const t = terminal();
    const answer = t.prompter.ask("Name: ");
    t.type("Home-PC\n");
    expect(await answer).toBe("Home-PC");
    expect(t.rawModes).toEqual([]);
  });

  it("handles backspace and ignores other control keys", async () => {
    const t = terminal();
    const answer = t.prompter.ask("Key: ", { hidden: true });
    t.type("abx\u007fc\u0001\n");
    expect(await answer).toBe("abc");
  });

  it("Ctrl+V that didn't paste: says nothing was pasted and asks again, instead of skipping", async () => {
    const t = terminal();
    const answer = t.prompter.ask("Read key: ", { hidden: true });
    t.type("\u0016");
    t.type("\r");
    t.type("\u001b[200~secret-value\u001b[201~\r");

    expect(await answer).toBe("secret-value");
    expect(t.written.join("")).toContain("Nothing was pasted");
    expect(t.written.join("")).toContain("Ctrl+Shift+V");
    expect(t.written.join("")).not.toContain("secret-value");
    expect(t.rawModes).toEqual([true, false]);
  });

  it("Enter again after the 'nothing was pasted' hint still skips", async () => {
    const t = terminal();
    const answer = t.prompter.ask("Read key: ", { hidden: true });
    t.type("\u0016\r");
    t.type("\r");
    expect(await answer).toBe("");
  });

  it("a plain Enter skips without a hint", async () => {
    const t = terminal();
    const answer = t.prompter.ask("Read key: ", { hidden: true });
    t.type("\r");
    expect(await answer).toBe("");
    expect(t.written.join("")).not.toContain("Nothing was pasted");
  });

  it("drops paste markers even when the terminal splits them across reads", async () => {
    const t = terminal();
    const answer = t.prompter.ask("Read key: ", { hidden: true });
    t.type("\u001b[20");
    t.type("0~secret-value\u001b[2");
    t.type("01~");
    t.type("\r");
    expect(await answer).toBe("secret-value");
  });

  it("cancels on Ctrl+C and still puts the terminal back", async () => {
    const t = terminal();
    const answer = t.prompter.ask("Key: ", { hidden: true });
    t.type("par\u0003");
    await expect(answer).rejects.toThrow("Setup cancelled.");
    expect(t.rawModes).toEqual([true, false]);
  });

  it("keeps text typed ahead for the next questions (piped input)", async () => {
    const t = terminal(false);
    const first = t.prompter.ask("A: ");
    t.type("one\r\ntwo\nthree\n");
    expect(await first).toBe("one");
    expect(await t.prompter.ask("B: ", { hidden: true })).toBe("two");
    expect(await t.prompter.ask("C: ")).toBe("three");
    expect(t.rawModes).toEqual([]);
  });

  it("answers empty once input has ended, instead of waiting forever", async () => {
    const t = terminal(false);
    const first = t.prompter.ask("A: ");
    t.type("last");
    t.emitter.emit("end");
    expect(await first).toBe("last");
    expect(await t.prompter.ask("B: ")).toBe("");
  });
});
