/** The bits of a terminal the prompts need, so tests can pass a fake one. */
export interface PromptInput {
  readonly isTTY?: boolean;
  setRawMode?(on: boolean): unknown;
  on(event: "data", listener: (chunk: Buffer | string) => void): unknown;
  on(event: "end", listener: () => void): unknown;
  off(event: "data", listener: (chunk: Buffer | string) => void): unknown;
  off(event: "end", listener: () => void): unknown;
  resume(): unknown;
  pause(): unknown;
}

export interface PromptOutput {
  write(text: string): unknown;
}

const ENTER = new Set(["\r", "\n"]);
const CANCEL = new Set(["\u0003", "\u0004"]); // Ctrl+C, Ctrl+D
const BACKSPACE = new Set(["\u007f", "\b"]);
// Some terminals wrap a paste in these markers; they are never part of an answer.
const PASTE_MARKERS = ["\u001b[200~", "\u001b[201~"];
const withoutPasteMarkers = (text: string): string =>
  PASTE_MARKERS.reduce((rest, marker) => rest.replaceAll(marker, ""), text);

/**
 * Asks questions on one terminal, one line at a time. One reader for every question, so text typed or pasted
 * ahead is kept for the next question instead of being lost.
 *
 * Hidden questions turn the terminal's echo off: nothing typed or pasted is shown, not even stars, so a key's
 * length doesn't show either. The answer stays in memory and is only returned. The terminal is always put back
 * to normal, on Enter, Ctrl+C, Ctrl+D or the end of input.
 */
export class Prompter {
  private pending = "";
  private ended = false;
  private readonly input: PromptInput;
  private readonly output: PromptOutput;

  constructor(input: PromptInput, output: PromptOutput) {
    this.input = input;
    this.output = output;
    input.on("end", () => {
      this.ended = true;
    });
  }

  ask(question: string, { hidden = false }: { readonly hidden?: boolean } = {}): Promise<string> {
    this.output.write(question);
    const raw = hidden && this.input.isTTY === true && this.input.setRawMode !== undefined;
    if (raw) this.input.setRawMode?.(true);

    return new Promise((resolve, reject) => {
      let typed = "";
      const finish = (error?: Error): void => {
        this.input.off("data", onData);
        this.input.off("end", onEnd);
        if (raw) this.input.setRawMode?.(false);
        this.input.pause();
        // With echo off, the Enter key isn't shown either, so move to the next line ourselves.
        if (raw) this.output.write("\n");
        if (error === undefined) resolve(typed);
        else reject(error);
      };
      /** Reads characters up to the end of the line; keeps the rest for the next question. True when done. */
      const take = (text: string): boolean => {
        const characters = Array.from(withoutPasteMarkers(text));
        for (const [index, character] of characters.entries()) {
          if (ENTER.has(character)) {
            const rest = characters.slice(index + 1).join("");
            this.pending = character === "\r" && rest.startsWith("\n") ? rest.slice(1) : rest;
            finish();
            return true;
          }
          if (CANCEL.has(character)) {
            this.pending = "";
            finish(new Error("Setup cancelled."));
            return true;
          }
          if (BACKSPACE.has(character)) typed = typed.slice(0, -1);
          else if (character >= " ") typed += character;
        }
        return false;
      };
      const onData = (chunk: Buffer | string): void => {
        take(chunk.toString("utf8"));
      };
      const onEnd = (): void => {
        finish();
      };

      const buffered = this.pending;
      this.pending = "";
      if (take(buffered)) return;
      if (this.ended) {
        finish();
        return;
      }
      this.input.on("data", onData);
      this.input.on("end", onEnd);
      this.input.resume();
    });
  }
}
