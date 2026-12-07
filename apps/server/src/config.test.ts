import { mkdtempSync, rmSync, statSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_PORT, ensureInstallId, ensureToken, loadConfig } from "./config.ts";

const tempDirs: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), "office-config-"));
  tempDirs.push(dir);
  return dir;
}
afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

const fixedRandom = (byte: number) => (size: number) => Buffer.alloc(size, byte);

describe("loadConfig", () => {
  it("uses ~/.parks-and-recs and port 4317 by default", () => {
    expect(loadConfig({}, "/home/owner")).toEqual({
      home: "/home/owner/.parks-and-recs",
      port: DEFAULT_PORT,
      dbPath: "/home/owner/.parks-and-recs/data/office.db",
      tokenPath: "/home/owner/.parks-and-recs/office.env",
      dashboardTokenPath: "/home/owner/.parks-and-recs/dashboard.env",
      claudeSettingsPath: "/home/owner/.claude/settings.json",
    });
  });

  it("follows OFFICE_HOME and OFFICE_PORT", () => {
    const config = loadConfig({ OFFICE_HOME: "/srv/office", OFFICE_PORT: "5000" }, "/home/owner");
    expect(config.home).toBe("/srv/office");
    expect(config.port).toBe(5000);
  });

  it("pins office life's day for the browser tests: OFFICE_LIFE_TIME and OFFICE_LIFE_SEED", () => {
    const config = loadConfig({ OFFICE_LIFE_TIME: "10:00", OFFICE_LIFE_SEED: "e2e-1" }, "/home/owner");
    expect(config.lifeTime).toBe("10:00");
    expect(config.lifeSeed).toBe("e2e-1");
  });

  it.each(["", "a seed with spaces", "x".repeat(65), "seed\n"])(
    "ignores a life seed it cannot use (%j)",
    (seed) => {
      expect(loadConfig({ OFFICE_LIFE_SEED: seed }, "/home/owner").lifeSeed).toBeUndefined();
    },
  );

  it.each(["0", "80", "70000", "4317abc", ""])("refuses the port %j", (port) => {
    expect(() => loadConfig({ OFFICE_PORT: port }, "/home/owner")).toThrow(/OFFICE_PORT/);
  });
});

describe("ensureToken (the secret key)", () => {
  it("creates a new random key on first start, readable only by the owner", () => {
    const path = join(tempDir(), "nested", "office.env");

    const token = ensureToken(path, fixedRandom(7));

    expect(token).toBe(Buffer.alloc(32, 7).toString("base64url"));
    expect(statSync(path).mode & 0o777).toBe(0o600);
  });

  it("keeps the same key on later starts", () => {
    const path = join(tempDir(), "office.env");
    const first = ensureToken(path, fixedRandom(1));

    expect(ensureToken(path, fixedRandom(2))).toBe(first);
  });

  it("refuses to start when other users could read the key file", () => {
    const path = join(tempDir(), "office.env");
    ensureToken(path, fixedRandom(1));
    chmodSync(path, 0o644);

    expect(() => ensureToken(path, fixedRandom(1))).toThrow(/chmod 600/);
  });

  it("refuses a key file it cannot understand, instead of making up a key", () => {
    const path = join(tempDir(), "office.env");
    writeFileSync(path, "something else\n", { mode: 0o600 });

    expect(() => ensureToken(path, fixedRandom(1))).toThrow(/OFFICE_TOKEN/);
  });
});

describe("ensureInstallId (one-office)", () => {
  it("adds a random install id to office.env once, keeping the key and the file private", () => {
    const path = join(tempDir(), "office.env");
    const token = ensureToken(path, fixedRandom(1));

    const id = ensureInstallId(path, fixedRandom(9));

    expect(id).toBe(`inst_${Buffer.alloc(8, 9).toString("hex")}`);
    expect(ensureInstallId(path, fixedRandom(3))).toBe(id);
    expect(ensureToken(path, fixedRandom(2))).toBe(token);
    expect(statSync(path).mode & 0o777).toBe(0o600);
  });
});
