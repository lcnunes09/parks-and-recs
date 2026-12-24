import type { LibraryRecord } from "@parks-and-recs/core";
import { describe, expect, it, vi } from "vitest";
import {
  fetchLibraryFromRelay,
  libraryAddressOnRelay,
  libraryAddressView,
  LibrarySync,
  LIBRARY_POLL_MS,
  putLibraryAgentOnRelay,
  rememberedAddress,
} from "./relay-library.ts";

const record = (over: Partial<LibraryRecord> = {}): LibraryRecord => ({
  slug: "builder",
  name: "Builder",
  short: "Builds.",
  description: "Builds.",
  rules: "## Role\nYou build.",
  version: 1,
  changedAt: 5,
  shared: true,
  projects: [],
  model: undefined,
  tools: [],
  ...over,
});

function setup(over: { records?: LibraryRecord[]; page?: unknown; canPush?: boolean } = {}) {
  let records = over.records ?? [record()];
  const put = vi.fn<(r: LibraryRecord) => Promise<boolean>>(() => Promise.resolve(true));
  const adopt = vi.fn<(raw: unknown) => boolean>(() => true);
  const fetchAgents = vi.fn<(after: number) => Promise<unknown>>(() =>
    Promise.resolve(over.page ?? { agents: [] }),
  );
  const sync = new LibrarySync({
    records: () => records,
    adopt,
    fetchAgents,
    ...(over.canPush === false ? {} : { put }),
  });
  return { sync, put, adopt, fetchAgents, setRecords: (next: LibraryRecord[]) => (records = next) };
}

describe("LibrarySync (shared-agent-library)", () => {
  it("sends every agent once, then only what changed", async () => {
    const { sync, put, setRecords } = setup({ records: [record(), record({ slug: "reviewer" })] });
    await sync.pollOnce();
    expect(put.mock.calls.map(([r]) => r.slug).sort()).toEqual(["builder", "reviewer"]);
    await sync.pollOnce();
    expect(put).toHaveBeenCalledTimes(2);
    setRecords([record({ version: 2, changedAt: 9 }), record({ slug: "reviewer" })]);
    await sync.pollOnce();
    expect(put).toHaveBeenCalledTimes(3);
    expect(put.mock.calls[2]?.[0]).toMatchObject({ slug: "builder", version: 2 });
  });

  it("never sends an untouched shipped default (changedAt 0): only agents edited or added here", async () => {
    const { sync, put } = setup({
      records: [record({ changedAt: 0 }), record({ slug: "mine", changedAt: 9 })],
    });
    await sync.pollOnce();
    expect(put.mock.calls.map(([r]) => r.slug)).toEqual(["mine"]);
  });

  it("skips an agent the relay refuses for good, so the agents after it are still sent, and does not retry it", async () => {
    const { sync, put } = setup({ records: [record({ slug: "big" }), record({ slug: "next" })] });
    put.mockImplementation((r) => Promise.resolve(r.slug !== "big"));
    await sync.pollOnce();
    expect(put.mock.calls.map(([r]) => r.slug)).toEqual(["big", "next"]);
    await sync.pollOnce();
    expect(put).toHaveBeenCalledTimes(2);
  });

  it("sends nothing when this computer has no key to write with, but still reads", async () => {
    const { sync, fetchAgents } = setup({ canPush: false });
    expect(await sync.pollOnce()).toBe(LIBRARY_POLL_MS);
    expect(fetchAgents).toHaveBeenCalledWith(0);
  });

  it("adopts what the relay lists, moves its place on, and does not send an adopted agent back", async () => {
    const incoming = record({ version: 4, changedAt: 7, rules: "## Role\nElsewhere." });
    const { sync, adopt, fetchAgents, put, setRecords } = setup({
      records: [],
      page: {
        agents: [
          { seq: 12, record: incoming },
          { seq: 13, record: "junk" },
        ],
      },
    });
    adopt.mockImplementation((raw) => {
      if (raw === incoming) setRecords([incoming]);
      return raw === incoming;
    });
    await sync.pollOnce();
    expect(adopt).toHaveBeenCalledTimes(2);
    expect(put).not.toHaveBeenCalled();
    await sync.pollOnce();
    expect(fetchAgents).toHaveBeenLastCalledWith(13);
  });

  it("keeps an agent to send again when the relay was unreachable, and backs off", async () => {
    const { sync, put } = setup();
    put.mockRejectedValueOnce(new Error("down"));
    const wait = await sync.pollOnce();
    expect(wait).toBeLessThan(LIBRARY_POLL_MS);
    await sync.pollOnce();
    expect(put).toHaveBeenCalledTimes(2);
  });

  it("backs off and keeps its place when the list cannot be read", async () => {
    const { sync, fetchAgents } = setup({ records: [] });
    fetchAgents.mockRejectedValueOnce(new Error("down"));
    expect(await sync.pollOnce()).toBeLessThan(LIBRARY_POLL_MS);
    fetchAgents.mockResolvedValueOnce({ agents: "no" });
    await sync.pollOnce();
    expect(fetchAgents).toHaveBeenLastCalledWith(0);
  });
});

describe("the library calls to the relay (shared-agent-library)", () => {
  const settings = { url: "https://relay.example", readKey: "r".repeat(43) };
  const ok = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

  it("reads with the read key and writes with the computer key, nothing else in the request", async () => {
    const calls: { url: string; init: RequestInit }[] = [];
    const doFetch = (url: string, init?: RequestInit) => {
      calls.push({ url, init: init ?? {} });
      return ok({ agents: [] });
    };
    await fetchLibraryFromRelay(settings, doFetch)(7);
    await putLibraryAgentOnRelay(settings, "c".repeat(43), doFetch)(record());
    expect(calls[0]?.url).toBe("https://relay.example/library?after=7");
    expect((calls[0]?.init.headers as Record<string, string>)["authorization"]).toBe(
      `Bearer ${"r".repeat(43)}`,
    );
    expect(calls[1]?.url).toBe("https://relay.example/library/builder");
    expect(calls[1]?.init.method).toBe("PUT");
    expect((calls[1]?.init.headers as Record<string, string>)["authorization"]).toBe(
      `Bearer ${"c".repeat(43)}`,
    );
  });

  it("leaves an agent alone when the relay already holds forty, and fails on any other refusal", async () => {
    await expect(putLibraryAgentOnRelay(settings, "c".repeat(43), () => ok("", 429))(record())).resolves.toBe(
      true,
    );
    // A refusal that will not change on its own (too big, wrong key) is told apart from a relay that is down.
    for (const status of [400, 401, 403, 413])
      await expect(
        putLibraryAgentOnRelay(settings, "c".repeat(43), () => ok("", status))(record()),
      ).resolves.toBe(false);
    await expect(
      putLibraryAgentOnRelay(settings, "c".repeat(43), () => ok("", 503))(record()),
    ).rejects.toThrow();
  });

  it("asks for the address with GET and replaces it with POST, and accepts only a 32-character word", async () => {
    const word = "ab".repeat(16);
    const methods: string[] = [];
    const doFetch = (_url: string, init?: RequestInit) => {
      methods.push(init?.method ?? "");
      return ok({ id: word });
    };
    const ask = libraryAddressOnRelay(settings, "c".repeat(43), doFetch);
    expect(await ask(false)).toBe(word);
    expect(await ask(true)).toBe(word);
    expect(methods).toEqual(["GET", "POST"]);
    await expect(
      libraryAddressOnRelay(settings, "c".repeat(43), () => ok({ id: "short" }))(false),
    ).rejects.toThrow();
  });

  it("tells a window the address, that sharing is needed without a computer key, or that the relay is silent", async () => {
    const word = "ab".repeat(16);
    const seen = libraryAddressView(settings, "c".repeat(43), () => ok({ id: word }));
    expect(await seen.read()).toEqual({ state: "ready", address: `${settings.url}/l/${word}` });
    expect(await libraryAddressView(settings, undefined).read()).toEqual({ state: "needs-sharing" });
    expect(await libraryAddressView(undefined, "c".repeat(43)).replace()).toEqual({ state: "needs-sharing" });
    expect(await libraryAddressView(settings, "c".repeat(43), () => ok("", 503)).read()).toEqual({
      state: "unavailable",
    });
  });

  it("keeps the last good address when the relay hiccups, and forgets it only when sharing is off", () => {
    const old = "https://relay.example/l/" + "a".repeat(32);
    const fresh = "https://relay.example/l/" + "b".repeat(32);
    expect(rememberedAddress(old, { state: "ready", address: fresh })).toBe(fresh);
    expect(rememberedAddress(old, { state: "unavailable" })).toBe(old);
    expect(rememberedAddress(old, { state: "needs-sharing" })).toBeUndefined();
    expect(rememberedAddress(undefined, { state: "unavailable" })).toBeUndefined();
  });
});
