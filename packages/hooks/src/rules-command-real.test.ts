import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GUIDE_VERSION } from "@parks-and-recs/core";
import { describe, expect, it } from "vitest";
import { readRulesVersion, realRulesPorts } from "./rules-command-real.ts";

const folder = () => mkdtempSync(join(tmpdir(), "rules-real-"));
const fetchOf = (response: () => Promise<Response>) => (() => response()) as unknown as typeof fetch;
const ports = (
  dir: string,
  cwd = dir,
  doFetch: typeof fetch = fetchOf(() => Promise.resolve(new Response("{}"))),
) => realRulesPorts({ folder: dir, cwd, doFetch });

describe("the real rules ports", () => {
  it("remembers the highest number read, and starts from 0 on a new computer", () => {
    const dir = folder();
    expect(ports(dir).readHighest()).toBe(0);
    ports(dir).writeHighest(7);
    expect(ports(dir).readHighest()).toBe(7);
  });

  it("starts from 0 when the memory file is damaged", () => {
    const dir = folder();
    writeFileSync(join(dir, "rules-read.json"), "not json");
    expect(ports(dir).readHighest()).toBe(0);
  });

  it("reads the trust file the setup wrote, and nothing when it is missing or not plain", () => {
    const dir = folder();
    expect(ports(dir).readTrust()).toBeUndefined();
    writeFileSync(
      join(dir, "trust.json"),
      JSON.stringify({ publicKey: "A".repeat(60), relay: "https://relay.example", n: 2 }),
    );
    expect(ports(dir).readTrust()?.relay).toBe("https://relay.example");
  });

  it("answers the status and the JSON, and status 0 when the relay cannot be reached", async () => {
    const dir = folder();
    const good = ports(
      dir,
      dir,
      fetchOf(() => Promise.resolve(Response.json({ a: 1 }))),
    );
    expect(await good.fetchRules("https://relay.example/rules/current")).toEqual({
      status: 200,
      body: { a: 1 },
    });
    const refused = ports(
      dir,
      dir,
      fetchOf(() => Promise.resolve(new Response("no", { status: 401 }))),
    );
    expect(await refused.fetchRules("https://r.example/x")).toEqual({ status: 401 });
    const down = ports(
      dir,
      dir,
      fetchOf(() => Promise.reject(new Error("offline"))),
    );
    expect(await down.fetchRules("https://r.example/x")).toEqual({ status: 0 });
    const notJson = ports(
      dir,
      dir,
      fetchOf(() => Promise.resolve(new Response("<html>"))),
    );
    expect(await notJson.fetchRules("https://r.example/x")).toEqual({ status: 200, body: undefined });
  });

  it("never follows a redirect: it asks with redirect set to error, so a redirect is 'could not be reached'", async () => {
    const dir = folder();
    const seen: RequestInit[] = [];
    const spy = ((_url: string, init: RequestInit) => {
      seen.push(init);
      return Promise.reject(new TypeError("redirect mode is set to error"));
    }) as unknown as typeof fetch;
    expect(await ports(dir, dir, spy).fetchRules("https://relay.example/rules/current")).toEqual({
      status: 0,
    });
    expect(seen[0]?.redirect).toBe("error");
  });

  it("refuses an answer that came from another address than the one asked", async () => {
    const dir = folder();
    const elsewhere = (() =>
      Promise.resolve({
        ok: true,
        status: 200,
        url: "https://evil.example/x",
        text: () => Promise.resolve("{}"),
      })) as unknown as typeof fetch;
    expect(await ports(dir, dir, elsewhere).fetchRules("https://relay.example/rules/current")).toEqual({
      status: 0,
    });
  });

  it("treats a body over the size limit as an answer it cannot read", async () => {
    const dir = folder();
    const big = ports(
      dir,
      dir,
      fetchOf(() => Promise.resolve(new Response(JSON.stringify({ x: "y".repeat(30_000) })))),
    );
    expect(await big.fetchRules("https://r.example/x")).toEqual({ status: 200, body: undefined });
  });

  it("finds the repository above the working folder and reads its CLAUDE.md", () => {
    const repo = folder();
    mkdirSync(join(repo, ".git"));
    mkdirSync(join(repo, "sub", "deep"), { recursive: true });
    writeFileSync(join(repo, "CLAUDE.md"), "hello");
    expect(ports(folder(), join(repo, "sub", "deep")).readRepo()).toEqual({ inRepo: true, text: "hello" });
  });

  it("says a repository has no file when it has none, and not a repository when there is no .git", () => {
    const repo = folder();
    mkdirSync(join(repo, ".git"));
    expect(ports(folder(), repo).readRepo()).toEqual({ inRepo: true });
    expect(ports(folder(), folder()).readRepo()).toEqual({ inRepo: false });
  });

  it("takes its minimum guide version from the core, so a reporter refuses rules older than itself", () => {
    expect(ports(folder()).minimumGuide).toBe(GUIDE_VERSION);
  });

  it("shows a time in words and never throws for a bad time", () => {
    const dir = folder();
    expect(ports(dir).localTime("2026-12-26T18:30:00.000Z")).toMatch(/2026/);
    expect(ports(dir).localTime("garbage")).toBe("an unknown time");
  });

  it("remembers the rules version it read, for the notes to carry, and says none when nothing was read or the file is damaged", async () => {
    const dir = folder();
    expect(readRulesVersion(dir)).toBeUndefined();
    await ports(dir).reportRead(10);
    expect(readRulesVersion(dir)).toBe(10);
    await ports(dir).reportRead(11);
    expect(readRulesVersion(dir)).toBe(11);
    writeFileSync(join(dir, "rules-version.json"), "not json");
    expect(readRulesVersion(dir)).toBeUndefined();
    writeFileSync(join(dir, "rules-version.json"), JSON.stringify({ version: "10; drop" }));
    expect(readRulesVersion(dir)).toBeUndefined();
  });
});
