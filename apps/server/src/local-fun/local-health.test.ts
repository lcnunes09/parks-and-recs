import { describe, expect, it, vi } from "vitest";
import { LocalHealth } from "./local-health.ts";
import type { FetchLike } from "./local-writer.ts";

const models = (...names: string[]): Response =>
  ({ ok: true, json: () => Promise.resolve({ data: names.map((id) => ({ id })) }) }) as Response;

function health(fetch: FetchLike, url = "http://127.0.0.1:11434") {
  let now = 1_000_000;
  const local = new LocalHealth({ fetch, url, model: "big:14b", now: () => now });
  return { local, later: (ms: number) => (now += ms) };
}

describe("LocalHealth", () => {
  it("is ready when the service answers and lists the model", async () => {
    const { local } = health(() => Promise.resolve(models("big:14b")));
    expect(await local.check()).toEqual({ state: "ready" });
    expect(local.current()).toEqual({ state: "ready" });
  });

  it("remembers when it last looked, and knows nothing before the first look", async () => {
    const { local } = health(() => Promise.resolve(models("big:14b")));
    expect(local.checkedAt()).toBeUndefined();
    await local.check();
    expect(local.checkedAt()).toBe(1_000_000);
  });

  it("says which model is missing", async () => {
    const { local } = health(() => Promise.resolve(models("other")));
    expect(await local.check()).toEqual({ state: "model_missing", model: "big:14b" });
  });

  it("is down when nothing answers or the answer is an error", async () => {
    expect((await health(() => Promise.reject(new Error("refused"))).local.check()).state).toBe("down");
    const failing: FetchLike = () => Promise.resolve({ ok: false, status: 500 } as Response);
    expect((await health(failing).local.check()).state).toBe("down");
  });

  it("refuses an address that is not on this computer without asking it", async () => {
    const fetch = vi.fn<FetchLike>(() => Promise.resolve(models("big:14b")));
    const { local } = health(fetch, "http://10.0.0.8:11434");
    expect(await local.check()).toEqual({ state: "refused" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it("knows nothing before the first check", () => {
    expect(health(() => Promise.resolve(models())).local.current()).toBeUndefined();
  });

  it("looks again at most once every 30 seconds on its own, but always when asked", async () => {
    const fetch = vi.fn<FetchLike>(() => Promise.resolve(models("big:14b")));
    const { local, later } = health(fetch);
    await local.refreshIfStale();
    await local.refreshIfStale();
    expect(fetch).toHaveBeenCalledTimes(1);
    later(31_000);
    await local.refreshIfStale();
    expect(fetch).toHaveBeenCalledTimes(2);
    await local.check();
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it("does not run two checks at once", async () => {
    let release: (r: Response) => void = () => undefined;
    const fetch = vi.fn<FetchLike>(
      () =>
        new Promise<Response>((resolve) => {
          release = resolve;
        }),
    );
    const { local } = health(fetch);
    const first = local.check();
    const second = local.check();
    release(models("big:14b"));
    await Promise.all([first, second]);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
