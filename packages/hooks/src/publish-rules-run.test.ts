import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { runPublishRules } from "./publish-rules-run.ts";

const COMPUTER = "c".repeat(43);
const ID = "0123456789abcdef0123456789abcdef";
const ENV = `OFFICE_RELAY_URL=https://relay.example/\nOFFICE_RELAY_COMPUTER_KEY=${COMPUTER}\n`;

function fakeRelay(options: { address?: number; put?: number } = {}) {
  const calls: string[] = [];
  let kept: string | undefined;
  const doFetch = ((url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    calls.push(`${method} ${url}`);
    if (url.endsWith("/library/address")) {
      return Promise.resolve(
        options.address === undefined || options.address === 200
          ? Response.json({ id: ID })
          : new Response("", { status: options.address }),
      );
    }
    if (method === "PUT") {
      if (options.put !== undefined && options.put !== 201)
        return Promise.resolve(new Response("", { status: options.put }));
      kept = init.body as string;
      return Promise.resolve(new Response("", { status: 201 }));
    }
    return Promise.resolve(kept === undefined ? new Response("", { status: 404 }) : new Response(kept));
  }) as typeof fetch;
  return { calls, doFetch, kept: () => kept };
}
const run = (relay: ReturnType<typeof fakeRelay>, env = ENV) =>
  runPublishRules({
    officeEnv: env,
    keyFolder: mkdtempSync(join(tmpdir(), "publish-rules-run-")),
    doFetch: relay.doFetch,
    now: () => new Date("2026-12-26T18:30:00.000Z"),
  });

describe("publishing the rules from this computer's office", () => {
  it("asks the relay for the library address, then publishes with it", async () => {
    const relay = fakeRelay();
    expect(await run(relay)).toBe("Rules published to the office relay.");
    expect(relay.calls).toContain("GET https://relay.example/library/address");
    expect(relay.kept()).toContain(`https://relay.example/l/${ID}`);
  });

  it("says nothing changed when the same rules are already online", async () => {
    const relay = fakeRelay();
    const keyFolder = mkdtempSync(join(tmpdir(), "publish-rules-run-"));
    const again = () =>
      runPublishRules({
        officeEnv: ENV,
        keyFolder,
        doFetch: relay.doFetch,
        now: () => new Date("2026-12-26T18:30:00.000Z"),
      });
    await again();
    expect(await again()).toBe("Rules are already up to date on the office relay.");
  });

  it("keeps the address already online when the address cannot be read, so one flaky read never wipes it", async () => {
    const good = fakeRelay();
    const keyFolder = mkdtempSync(join(tmpdir(), "publish-rules-run-"));
    const go = (relay: ReturnType<typeof fakeRelay>) =>
      runPublishRules({
        officeEnv: ENV,
        keyFolder,
        doFetch: relay.doFetch,
        now: () => new Date("2026-12-26T18:30:00.000Z"),
      });
    await go(good);
    expect(good.kept()).toContain(`/l/${ID}`);
    // The same relay now fails the address read: nothing new goes out and the address stays online.
    const flaky = {
      ...good,
      doFetch: ((url: string, init?: RequestInit) =>
        url.endsWith("/library/address")
          ? Promise.resolve(new Response("", { status: 500 }))
          : good.doFetch(url, init)) as typeof fetch,
    };
    expect(await go(flaky)).toBe("Rules are already up to date on the office relay.");
    expect(good.kept()).toContain(`/l/${ID}`);
  });

  it("publishes without an address on a first run when the address cannot be read", async () => {
    const relay = fakeRelay({ address: 500 });
    expect(await run(relay)).toBe("Rules published to the office relay.");
    expect(relay.kept()).not.toContain("/l/");
  });

  it.each([
    ["no relay settings", ""],
    [
      "a relay address that is not https",
      `OFFICE_RELAY_URL=http://relay.example\nOFFICE_RELAY_COMPUTER_KEY=${COMPUTER}\n`,
    ],
    ["no computer key", "OFFICE_RELAY_URL=https://relay.example\n"],
  ])("does nothing and says so for %s", async (_name, env) => {
    const relay = fakeRelay();
    expect(await run(relay, env)).toBe("Rules not published: this computer has no relay settings.");
    expect(relay.calls).toEqual([]);
  });

  it("says in fixed words when the relay refuses or cannot be reached, and never prints the key", async () => {
    const refused = await run(fakeRelay({ put: 401 }));
    expect(refused).toBe("Rules not published: the office relay refused them.");
    const down = await runPublishRules({
      officeEnv: ENV,
      keyFolder: mkdtempSync(join(tmpdir(), "publish-rules-run-")),
      doFetch: () => Promise.reject(new Error("offline")),
      now: () => new Date(),
    });
    expect(down).toBe("Rules not published: the office relay could not be reached.");
    expect(refused + down).not.toContain(COMPUTER);
  });
});
