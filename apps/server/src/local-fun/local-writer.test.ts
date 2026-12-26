import type { Prompt } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import { LocalWriter, type FetchLike } from "./local-writer.ts";

const PROMPT: Prompt = { system: "You are the office.", user: "Leo and Priya meet at the café." };
const reply = (body: unknown, ok = true): Response =>
  ({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(body) }) as Response;
const good = {
  choices: [
    {
      finish_reason: "stop",
      message: { content: JSON.stringify({ lines: [{ speaker: "Leo", text: "Morning!" }] }) },
    },
  ],
  usage: { prompt_tokens: 40, completion_tokens: 9 },
};
const writer = (fetch: FetchLike, timeoutMs = 20_000) =>
  new LocalWriter({ fetch, url: "http://127.0.0.1:11434", model: "m", timeoutMs });

describe("LocalWriter", () => {
  it("parses a good answer into lines and usage", async () => {
    const answer = await writer(() => Promise.resolve(reply(good))).write(PROMPT, 120);
    expect(answer).toEqual({
      lines: [{ speaker: "Leo", text: "Morning!" }],
      usage: { input_tokens: 40, output_tokens: 9 },
      complete: true,
      free: true,
    });
  });

  it("refuses to follow a redirect, which could lead off this computer", async () => {
    const fetch = vi.fn<FetchLike>(() => Promise.resolve(reply(good)));
    await writer(fetch).write(PROMPT, 120);
    expect((fetch.mock.calls[0] as [string, RequestInit])[1].redirect).toBe("error");
  });

  it("sends only the shared prompt text, to this computer, without streaming", async () => {
    const fetch = vi.fn<FetchLike>(() => Promise.resolve(reply(good)));
    await writer(fetch).write(PROMPT, 120);
    const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("http://127.0.0.1:11434/v1/chat/completions");
    const body = JSON.parse(init.body as string) as Record<string, unknown>;
    expect(body.messages).toEqual([
      { role: "system", content: PROMPT.system },
      { role: "user", content: PROMPT.user },
    ]);
    expect(body).toMatchObject({ model: "m", max_tokens: 120, stream: false });
    expect(Object.keys(body).sort()).toEqual(
      ["max_tokens", "messages", "model", "response_format", "stream", "temperature"].sort(),
    );
  });

  it("treats a length stop as incomplete", async () => {
    const cut = { ...good, choices: [{ ...good.choices[0], finish_reason: "length" }] };
    expect((await writer(() => Promise.resolve(reply(cut))).write(PROMPT, 5)).complete).toBe(false);
  });

  it("treats bad JSON as lines it cannot read", async () => {
    const bad = { ...good, choices: [{ finish_reason: "stop", message: { content: "not json" } }] };
    const answer = await writer(() => Promise.resolve(reply(bad))).write(PROMPT, 120);
    expect(answer.lines).toBeUndefined();
  });

  it("throws when the service answers with an error", async () => {
    await expect(writer(() => Promise.resolve(reply({}, false))).write(PROMPT, 120)).rejects.toThrow();
  });

  it("gives up after the timeout", async () => {
    const slow: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("aborted"));
        });
      });
    await expect(writer(slow, 20).write(PROMPT, 120)).rejects.toThrow();
  });

  it("refuses an address that is not on this computer, and sends nothing", async () => {
    const fetch = vi.fn<FetchLike>(() => Promise.resolve(reply(good)));
    const remote = new LocalWriter({ fetch, url: "http://192.168.1.9:11434", model: "m", timeoutMs: 1000 });
    await expect(remote.write(PROMPT, 120)).rejects.toThrow(/this computer/);
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("LocalWriter.ask", () => {
  const answer = (content: string, finish = "stop") =>
    new Response(JSON.stringify({ choices: [{ finish_reason: finish, message: { content } }] }), {
      status: 200,
    });
  const writerWith = (response: Response, seen: { body?: string } = {}) =>
    new LocalWriter({
      fetch: (_url, init) => {
        seen.body = typeof init?.body === "string" ? init.body : "";
        return Promise.resolve(response);
      },
      url: "http://127.0.0.1:11435",
      model: "m",
      timeoutMs: 1000,
    });
  const prompt = { system: "s", user: "u" };

  it("returns the parsed JSON and asks for the wish shape", async () => {
    const seen: { body?: string } = {};
    const out = await writerWith(answer('{"wish":"I want a walk"}'), seen).ask(prompt, 50);
    expect(out).toEqual({ wish: "I want a walk" });
    expect(seen.body).toContain('"name":"wish"');
  });

  it("a cut-off or broken answer is undefined", async () => {
    expect(await writerWith(answer('{"wish":"x"}', "length")).ask(prompt, 50)).toBeUndefined();
    expect(await writerWith(answer("not json")).ask(prompt, 50)).toBeUndefined();
  });

  it("refuses an address that is not on this computer", async () => {
    const writer = new LocalWriter({
      fetch: () => Promise.resolve(answer("{}")),
      url: "http://example.com",
      model: "m",
      timeoutMs: 1,
    });
    await expect(writer.ask(prompt, 5)).rejects.toThrow(/this computer/);
  });
});

describe("LocalWriter with sparse answers", () => {
  const fetchOf = (body: unknown) => () =>
    Promise.resolve(new Response(JSON.stringify(body), { status: 200 }));
  const make = (body: unknown) =>
    new LocalWriter({ fetch: fetchOf(body), url: "http://127.0.0.1:11435", model: "m", timeoutMs: 1000 });

  it("an answer with no choices, content or usage is empty and counts zero", async () => {
    const out = await make({}).write(PROMPT, 10);
    expect(out.usage).toEqual({ input_tokens: 0, output_tokens: 0 });
    expect(out.complete).toBe(false);
  });

  it("ask with no content is undefined", async () => {
    expect(await make({ choices: [{ finish_reason: "stop" }] }).ask(PROMPT, 10)).toBeUndefined();
    expect(await make({}).ask(PROMPT, 10)).toBeUndefined();
  });
});
