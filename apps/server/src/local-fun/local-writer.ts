import { WISH_SCHEMA, isLoopbackUrl, type Prompt } from "@parks-and-recs/core";
import { LINES_SCHEMA, linesOf } from "../budget/anthropic-writer.ts";
import type { Writer, WriterAnswer } from "../budget/fun-desk.ts";

/** The part of `fetch` the writer uses, so tests hand it a fake. */
export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface LocalWriterOptions {
  readonly fetch: FetchLike;
  /** The service's address; must be on this computer, checked again on every call. */
  readonly url: string;
  readonly model: string;
  /** A call that takes longer is given up (the first call after idle loads the model). */
  readonly timeoutMs: number;
}

interface ChatAnswer {
  readonly choices?: readonly {
    readonly finish_reason?: string;
    readonly message?: { readonly content?: string };
  }[];
  readonly usage?: { readonly prompt_tokens?: number; readonly completion_tokens?: number };
}

/**
 * Writes lines with the model on this computer through an OpenAI-compatible endpoint (Ollama's, in its own
 * container). It sends exactly the prompt text the paid writer sends, and nothing else: the shape of the answer is
 * enforced by the endpoint's structured output, not by extra words in the prompt. Every check on the lines
 * happens in `FunDesk`.
 */
export class LocalWriter implements Writer {
  readonly #options: LocalWriterOptions;

  constructor(options: LocalWriterOptions) {
    this.#options = options;
  }

  async write(prompt: Prompt, maxTokens: number): Promise<WriterAnswer> {
    const data = await this.#post(prompt, maxTokens, "lines", LINES_SCHEMA);
    const choice = data.choices?.at(0);
    return {
      lines: linesOf(choice?.message?.content ?? ""),
      usage: {
        input_tokens: data.usage?.prompt_tokens ?? 0,
        output_tokens: data.usage?.completion_tokens ?? 0,
      },
      complete: choice?.finish_reason === "stop",
      free: true,
    };
  }

  /**
   * One short free-time wish (local-free-time-choices): the parsed JSON `{ wish, want?, outside? }`, unchecked.
   * An answer that was cut off or is not JSON is `undefined`. Nothing here runs or opens what the model wrote.
   */
  async ask(prompt: Prompt, maxTokens: number): Promise<unknown> {
    const data = await this.#post(prompt, maxTokens, "wish", WISH_SCHEMA);
    const choice = data.choices?.at(0);
    if (choice?.finish_reason !== "stop") return undefined;
    try {
      return JSON.parse(choice.message?.content ?? "") as unknown;
    } catch {
      return undefined;
    }
  }

  async #post(prompt: Prompt, maxTokens: number, name: string, schema: object): Promise<ChatAnswer> {
    const { fetch, url, model, timeoutMs } = this.#options;
    if (!isLoopbackUrl(url)) throw new Error("The local model must be on this computer.");
    const response = await fetch(`${url.replace(/\/+$/, "")}/v1/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      signal: AbortSignal.timeout(timeoutMs),
      // A redirect could lead off this computer; the loopback check only covers the address we were given.
      redirect: "error",
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user },
        ],
        max_tokens: maxTokens,
        temperature: 0.8,
        stream: false,
        response_format: { type: "json_schema", json_schema: { name, strict: true, schema } },
      }),
    });
    if (!response.ok) throw new Error(`The local model answered ${String(response.status)}.`);
    return (await response.json()) as ChatAnswer;
  }
}
