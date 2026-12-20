import { describe, expect, it } from "vitest";
import { BUILD_LIMIT_MS, installStatus, type ReleaseAsset } from "./install-status.ts";

const TAG = "v0.17.0";
const PUBLISHED = Date.parse("2026-12-20T10:00:00Z");
const minutesAfter = (m: number) => new Date(PUBLISHED + m * 60_000);

const uploaded = (name: string): ReleaseAsset => ({ name, state: "uploaded" });
const pkg = uploaded(`parks-and-recs-${TAG}.tgz`);
const sum = uploaded(`parks-and-recs-${TAG}.tgz.sha256`);

const base = { tag: TAG, publishedAt: new Date(PUBLISHED), installedVersion: null as string | null };

describe("installStatus", () => {
  it("is ready only when both the install file and its checksum are uploaded", () => {
    expect(installStatus({ ...base, assets: [pkg, sum], now: minutesAfter(4) })).toBe("ready");
  });

  it("is building when no file is attached yet", () => {
    expect(installStatus({ ...base, assets: [], now: minutesAfter(1) })).toBe("building");
  });

  it("is building when only the install file is attached", () => {
    expect(installStatus({ ...base, assets: [pkg], now: minutesAfter(3) })).toBe("building");
  });

  it("is building when only the checksum is attached", () => {
    expect(installStatus({ ...base, assets: [sum], now: minutesAfter(3) })).toBe("building");
  });

  it("treats a half-sent file as not there", () => {
    const half: ReleaseAsset = { name: pkg.name, state: "starter" };
    expect(installStatus({ ...base, assets: [half, sum], now: minutesAfter(3) })).toBe("building");
  });

  it("ignores files that belong to another version", () => {
    const other = [uploaded("parks-and-recs-v0.16.0.tgz"), uploaded("parks-and-recs-v0.16.0.tgz.sha256")];
    expect(installStatus({ ...base, assets: other, now: minutesAfter(2) })).toBe("building");
  });

  it("stays building one second before 20 minutes and is missing at exactly 20 minutes", () => {
    const justBefore = new Date(PUBLISHED + BUILD_LIMIT_MS - 1000);
    expect(installStatus({ ...base, assets: [], now: justBefore })).toBe("building");
    expect(installStatus({ ...base, assets: [], now: minutesAfter(20) })).toBe("missing");
    expect(installStatus({ ...base, assets: [pkg], now: minutesAfter(45) })).toBe("missing");
  });

  it("is ready again when the files turn up late", () => {
    expect(installStatus({ ...base, assets: [pkg, sum], now: minutesAfter(40) })).toBe("ready");
  });

  it("is installed when this computer already runs the tag, whatever the files say", () => {
    const installed = { ...base, installedVersion: TAG };
    expect(installStatus({ ...installed, assets: [], now: minutesAfter(1) })).toBe("installed");
    expect(installStatus({ ...installed, assets: [pkg, sum], now: minutesAfter(30) })).toBe("installed");
  });

  it("does not call another installed version 'installed'", () => {
    expect(
      installStatus({ ...base, installedVersion: "v0.16.0", assets: [pkg, sum], now: minutesAfter(5) }),
    ).toBe("ready");
  });

  it("never says ready when the publish time is unknown or in the future", () => {
    expect(installStatus({ ...base, publishedAt: null, assets: [], now: minutesAfter(60) })).toBe("building");
    expect(installStatus({ ...base, assets: [], now: new Date(PUBLISHED - 5000) })).toBe("building");
  });
});
