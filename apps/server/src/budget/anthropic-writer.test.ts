import { describe, expect, it, vi } from "vitest";
import {
  AnthropicWriter,
  FUN_MODEL,
  anthropicWriter,
  funKeyFrom,
  type MessagesClient,
} from "./anthropic-writer.ts";

const PROMPT = { system: "Be kind.", user: "Leo and Priya at the café." };
const USAGE = {
  input_tokens: 120,
  output_tokens: 30,
  cache_creation_input_tokens: null,
  cache_read_input_tokens: null,
};

function client(response: unknown) {
  const create = vi.fn(() => Promise.resolve(response));
  return { client: { messages: { create } } as unknown as MessagesClient, create };
}
const text = (body: string, stop = "end_turn") => ({
  content: [{ type: "text", text: body }],
  stop_reason: stop,
  usage: USAGE,
});

describe("AnthropicWriter", () => {
  it("asks the small model for JSON lines with no thinking and low effort", async () => {
    const { client: c, create } = client(text(JSON.stringify({ lines: [{ speaker: "Leo", text: "Hi!" }] })));

    const answer = await new AnthropicWriter(c).write(PROMPT, 120);

    expect(answer).toEqual({ lines: [{ speaker: "Leo", text: "Hi!" }], usage: USAGE, complete: true });
    const body = (create.mock.calls[0] as unknown as [Record<string, unknown>])[0];
    expect(body).toMatchObject({
      model: FUN_MODEL,
      max_tokens: 120,
      system: "Be kind.",
      messages: [{ role: "user", content: "Leo and Priya at the café." }],
      thinking: { type: "disabled" },
      output_config: { effort: "low", format: { type: "json_schema" } },
    });
    expect(FUN_MODEL).toBe("claude-haiku-5-5");
  });

  it("marks a cut-off or refused answer as not complete, and keeps its usage for the record", async () => {
    const cut = await new AnthropicWriter(client(text('{"lines": [', "max_tokens")).client).write(
      PROMPT,
      120,
    );
    expect(cut).toEqual({ lines: undefined, usage: USAGE, complete: false });

    const refused = await new AnthropicWriter(
      client({ content: [], stop_reason: "refusal", usage: USAGE }).client,
    ).write(PROMPT, 120);
    expect(refused.complete).toBe(false);
  });

  it("gives no lines for an answer that is not the JSON it asked for", async () => {
    const answer = await new AnthropicWriter(client(text("Sure! Here you go")).client).write(PROMPT, 120);
    expect(answer.lines).toBeUndefined();
  });

  it("lets a failed call throw, so nothing is charged", async () => {
    const failing = {
      messages: { create: () => Promise.reject(new Error("overloaded")) },
    } as unknown as MessagesClient;
    await expect(new AnthropicWriter(failing).write(PROMPT, 120)).rejects.toThrow("overloaded");
  });
});

describe("funKeyFrom", () => {
  it("No key: reads the fun key from the office's settings file, and nothing else counts as one", () => {
    expect(funKeyFrom("OFFICE_TOKEN=abc\nANTHROPIC_API_KEY=sk-ant-api03-abc_DEF-123\n")).toBe(
      "sk-ant-api03-abc_DEF-123",
    );
    expect(funKeyFrom("OFFICE_TOKEN=abc\n")).toBeUndefined();
    expect(funKeyFrom("ANTHROPIC_API_KEY=\n")).toBeUndefined();
    expect(funKeyFrom("ANTHROPIC_API_KEY=paste-your-key-here\n")).toBeUndefined();
    expect(funKeyFrom("ANTHROPIC_API_KEY=sk-ant-has space\n")).toBeUndefined();
  });
});

describe("anthropicWriter", () => {
  it("builds the real writer from a key without calling anyone", () => {
    expect(anthropicWriter("sk-ant-test-0000000000")).toBeInstanceOf(AnthropicWriter);
  });
});
