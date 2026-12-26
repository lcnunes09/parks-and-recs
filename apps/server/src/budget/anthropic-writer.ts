import Anthropic from "@anthropic-ai/sdk";
import type { Prompt } from "@parks-and-recs/core";
import { settingOf } from "../relay/relay-collector.ts";
import type { Writer, WriterAnswer } from "./fun-desk.ts";

/** The small, low-cost model for fun lines (approved in the tokens-and-budgets change). */
export const FUN_MODEL = "claude-haiku-5-5";
/** A call that takes longer than this is dropped and the page keeps its written lines. */
const TIMEOUT_MS = 10_000;

/** Just the part of the SDK the writer uses, so tests can hand it a fake (Interface Segregation). */
export interface MessagesClient {
  readonly messages: Pick<Anthropic["messages"], "create">;
}

/** The answer's shape, enforced by the API's structured outputs, so it is parsed rather than guessed. */
export const LINES_SCHEMA = {
  type: "object",
  properties: {
    lines: {
      type: "array",
      items: {
        type: "object",
        properties: { speaker: { type: "string" }, text: { type: "string" } },
        required: ["speaker", "text"],
        additionalProperties: false,
      },
    },
  },
  required: ["lines"],
  additionalProperties: false,
} as const;

export function linesOf(text: string): unknown {
  try {
    const parsed: unknown = JSON.parse(text);
    return typeof parsed === "object" && parsed !== null ? (parsed as { lines?: unknown }).lines : undefined;
  } catch {
    return undefined;
  }
}

/** Calls the model through Anthropic's official library. Every check on the lines happens in `FunDesk`. */
export class AnthropicWriter implements Writer {
  readonly #client: MessagesClient;

  constructor(client: MessagesClient) {
    this.#client = client;
  }

  async write(prompt: Prompt, maxTokens: number): Promise<WriterAnswer> {
    const response = await this.#client.messages.create({
      model: FUN_MODEL,
      max_tokens: maxTokens,
      system: prompt.system,
      messages: [{ role: "user", content: prompt.user }],
      // Every token is a visible line: no thinking (allowed on this model at low effort).
      thinking: { type: "disabled" },
      output_config: { effort: "low", format: { type: "json_schema", schema: LINES_SCHEMA } },
    });
    const text = response.content.flatMap((block) => (block.type === "text" ? [block.text] : [])).join("");
    return { lines: linesOf(text), usage: response.usage, complete: response.stop_reason === "end_turn" };
  }
}

/** The real client: the key from the settings file only (never the environment), a 10 s limit and no retries. */
export function anthropicWriter(apiKey: string): AnthropicWriter {
  return new AnthropicWriter(new Anthropic({ apiKey, timeout: TIMEOUT_MS, maxRetries: 0 }));
}

const KEY = /^sk-ant-[A-Za-z0-9_-]{8,}$/;

/** The fun key from office.env, or undefined (the fun budget is off). Anything that is not a key is ignored. */
export function funKeyFrom(officeEnv: string): string | undefined {
  const key = settingOf(officeEnv, "ANTHROPIC_API_KEY");
  return key !== undefined && KEY.test(key) ? key : undefined;
}
