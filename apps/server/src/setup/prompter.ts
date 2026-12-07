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
const isControl = (character: string): boolean => character < " " || character === "\u007f";
/** The answer: paste markers removed (even ones a terminal split across reads), then other control keys. */
const answerOf = (keys: string): string =>
  Array.from(withoutPasteMarkers(keys))
    .filter((character) => !isControl(character))
    .join("");
/** At a hidden prompt, nothing shows, so a Ctrl+V that didn't paste looks like it worked. Say so, once. */
export const NOTHING_PASTED =
  "\nNothing was pasted: Ctrl+V doesn't paste in this terminal. Paste with Ctrl+Shift+V or a right-click,\n" +
  "then press Enter. Or press Enter again to skip: ";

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
      // Every key since the question, control keys included, so paste markers split across reads can still be
      // found and removed whole. The answer is worked out from it on Enter.
      let keys = "";
      let hinted = false;
      const finish = (error?: Error): void => {
        this.input.off("data", onData);
        this.input.off("end", onEnd);
        if (raw) this.input.setRawMode?.(false);
        this.input.pause();
        // With echo off, the Enter key isn't shown either, so move to the next line ourselves.
        if (raw) this.output.write("\n");
        if (error === undefined) resolve(answerOf(keys));
        else reject(error);
      };
      /** Reads characters up to the end of the line; keeps the rest for the next question. True when done. */
      const take = (text: string): boolean => {
        const characters = Array.from(text);
        for (const [index, character] of characters.entries()) {
          if (ENTER.has(character)) {
            const rest = characters.slice(index + 1).join("");
            const next = character === "\r" && rest.startsWith("\n") ? rest.slice(1) : rest;
            // Enter with nothing but control keys before it (such as a Ctrl+V that didn't paste): explain and
            // keep listening, instead of quietly skipping the key.
            if (hidden && !hinted && keys !== "" && answerOf(keys) === "") {
              hinted = true;
              keys = "";
              this.output.write(NOTHING_PASTED);
              return take(next);
            }
            this.pending = next;
            finish();
            return true;
          }
          if (CANCEL.has(character)) {
            this.pending = "";
            finish(new Error("Setup cancelled."));
            return true;
          }
          if (BACKSPACE.has(character)) keys = Array.from(keys).slice(0, -1).join("");
          else keys += character;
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
