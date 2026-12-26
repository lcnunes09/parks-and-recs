import type { LocalFunSettings, Prompt } from "@parks-and-recs/core";
import type { Route, Writer, WriterAnswer, WriteOptions } from "../budget/fun-desk.ts";

/** What the chooser needs from `LocalFun`. */
export interface LocalGate {
  settings(): LocalFunSettings;
  available(): boolean;
  run<T>(call: () => Promise<T>, usable?: (result: T) => boolean): Promise<T>;
  refresh(): void;
}

export interface ChooseWriterDeps {
  /** The paid writer; undefined when there is no paid key. */
  readonly paid: Writer | undefined;
  readonly local: Writer;
  readonly gate: LocalGate;
}

/** A local answer the office can use: it ran to its end and holds at least one line. */
const usableAnswer = (answer: WriterAnswer): boolean =>
  answer.complete && Array.isArray(answer.lines) && answer.lines.length > 0;

/**
 * Picks the writer for each line from the owner's mode, so `FunDesk` keeps one job and each writer one job:
 * off = paid only (today's behaviour); back up = paid, then local when paid cannot; replace = local, then paid when
 * local fails and the paid allowance has room. The paid writer is never called without room for it.
 */
export class ChooseWriter implements Writer {
  readonly #deps: ChooseWriterDeps;

  constructor(deps: ChooseWriterDeps) {
    this.#deps = deps;
  }

  plan(paidRoom: boolean): Route {
    const { paid, gate } = this.#deps;
    gate.refresh();
    const { on, mode } = gate.settings();
    const payable = paid !== undefined && paidRoom;
    if (!on) return payable ? "paid" : "none";
    const local = gate.available();
    if (mode === "replace") return local ? "local" : payable ? "paid" : "none";
    return payable ? "paid" : local ? "local" : "none";
  }

  async write(
    prompt: Prompt,
    maxTokens: number,
    options: WriteOptions = { paidRoom: true },
  ): Promise<WriterAnswer> {
    const { paid, local, gate } = this.#deps;
    const route = this.plan(options.paidRoom);
    if (route === "none") throw new Error("No writer is available.");
    const viaLocal = () => gate.run(() => local.write(prompt, maxTokens), usableAnswer);
    const viaPaid = () => (paid as Writer).write(prompt, maxTokens);
    if (route === "local") {
      try {
        return await viaLocal();
      } catch (error) {
        // Replace mode: the paid writer steps in only when it has room.
        if (paid !== undefined && options.paidRoom) return viaPaid();
        throw error;
      }
    }
    try {
      return await viaPaid();
    } catch (error) {
      if (gate.settings().on && gate.settings().mode === "backup" && gate.available()) return viaLocal();
      throw error;
    }
  }
}
