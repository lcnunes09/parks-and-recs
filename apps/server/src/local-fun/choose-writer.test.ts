import type { LocalFunSettings, Prompt } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import type { Writer, WriterAnswer } from "../budget/fun-desk.ts";
import { ChooseWriter } from "./choose-writer.ts";

const PROMPT: Prompt = { system: "s", user: "u" };
const said = (who: string, free = false): WriterAnswer => ({
  lines: [{ speaker: who, text: "hi" }],
  usage: { input_tokens: 1, output_tokens: 1 },
  complete: true,
  ...(free ? { free: true } : {}),
});

function make(options: {
  settings: LocalFunSettings;
  paid?: Writer["write"] | null;
  local?: Writer["write"];
  available?: boolean;
}) {
  const paid =
    options.paid === null
      ? undefined
      : { write: vi.fn(options.paid ?? (() => Promise.resolve(said("paid")))) };
  const local = { write: vi.fn(options.local ?? (() => Promise.resolve(said("local", true)))) };
  const judged: ((result: unknown) => boolean)[] = [];
  const gate = {
    settings: () => options.settings,
    available: () => options.available ?? true,
    judged,
    run: <T>(call: () => Promise<T>, usable?: (result: T) => boolean) => {
      judged.push(usable as (result: unknown) => boolean);
      return call();
    },
    refresh: vi.fn(),
  };
  return { writer: new ChooseWriter({ paid, local, gate }), paid, local, gate };
}
const off: LocalFunSettings = { on: false, mode: "backup", choices: false, countRequests: false };
const backup: LocalFunSettings = { on: true, mode: "backup", choices: false, countRequests: false };
const replace: LocalFunSettings = { on: true, mode: "replace", choices: false, countRequests: false };
const ask = (w: ChooseWriter, paidRoom = true) => w.write(PROMPT, 100, { paidRoom });

describe("ChooseWriter local answers", () => {
  it("tells the gate what a usable local answer is: complete, with at least one line", async () => {
    const { writer, gate } = make({ settings: replace });
    await ask(writer);
    const usable = gate.judged.at(0) as (answer: WriterAnswer) => boolean;
    expect(usable(said("local", true))).toBe(true);
    expect(usable({ ...said("local", true), complete: false })).toBe(false);
    expect(usable({ ...said("local", true), lines: [] })).toBe(false);
    expect(usable({ ...said("local", true), lines: undefined })).toBe(false);
  });
});

describe("ChooseWriter planning", () => {
  it.each([
    ["off, paid has room", off, true, true, "paid"],
    ["off, paid has no room", off, false, true, "none"],
    ["back up, paid has room", backup, true, true, "paid"],
    ["back up, paid used up", backup, false, true, "local"],
    ["back up, paid used up, local not available", backup, false, false, "none"],
    ["replace, local ready", replace, true, true, "local"],
    ["replace, local not available, paid has room", replace, true, false, "paid"],
    ["replace, nothing available", replace, false, false, "none"],
  ] as const)("%s → %s", (_name, settings, paidRoom, available, route) => {
    expect(make({ settings, available }).writer.plan(paidRoom)).toBe(route);
  });

  it("without a paid key: back up still uses local, off uses nothing", () => {
    expect(make({ settings: backup, paid: null }).writer.plan(true)).toBe("local");
    expect(make({ settings: off, paid: null }).writer.plan(true)).toBe("none");
  });
});

describe("ChooseWriter writing", () => {
  it("off: only the paid writer is ever called, as today", async () => {
    const { writer, paid, local } = make({ settings: off });
    expect((await ask(writer)).lines).toEqual([{ speaker: "paid", text: "hi" }]);
    expect(local.write).not.toHaveBeenCalled();
    expect(paid?.write).toHaveBeenCalledTimes(1);
  });

  it("back up: local writes when the paid call fails, and the answer is free", async () => {
    const { writer } = make({ settings: backup, paid: () => Promise.reject(new Error("down")) });
    const answer = await ask(writer);
    expect(answer.free).toBe(true);
  });

  it("back up: when paid fails and local is not available the failure is passed on (written lines)", async () => {
    const { writer } = make({
      settings: backup,
      paid: () => Promise.reject(new Error("down")),
      available: false,
    });
    await expect(ask(writer)).rejects.toThrow("down");
  });

  it("replace: local first; the paid writer is not called when local answers", async () => {
    const { writer, paid } = make({ settings: replace });
    expect((await ask(writer)).free).toBe(true);
    expect(paid?.write).not.toHaveBeenCalled();
  });

  it("replace: when local fails the paid writer is used if it has room, otherwise the failure is passed on", async () => {
    const failing = () => Promise.reject(new Error("slow"));
    const withRoom = make({ settings: replace, local: failing });
    expect((await ask(withRoom.writer)).free).toBeUndefined();
    const noRoom = make({ settings: replace, local: failing });
    await expect(ask(noRoom.writer, false)).rejects.toThrow("slow");
    expect(noRoom.paid?.write).not.toHaveBeenCalled();
  });

  it("never calls the paid writer without room", async () => {
    const { writer, paid } = make({ settings: backup, available: true });
    await ask(writer, false);
    expect(paid?.write).not.toHaveBeenCalled();
  });

  it("asks the service to refresh its check each time it plans", () => {
    const { writer, gate } = make({ settings: backup });
    writer.plan(true);
    expect(gate.refresh).toHaveBeenCalled();
  });
});
