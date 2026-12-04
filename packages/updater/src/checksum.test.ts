import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseChecksumFile, sha256File } from "./checksum.ts";

describe("parseChecksumFile", () => {
  it("reads the hash from sha256sum output", () => {
    const hash = "0123456789abcdef".repeat(4);
    expect(parseChecksumFile(`${hash}  parks-and-recs-v1.0.0.tgz\n`)).toBe(hash);
  });

  it("accepts upper-case hashes and normalises them", () => {
    expect(parseChecksumFile(`${"AB".repeat(32)}  x.tgz`)).toBe("ab".repeat(32));
  });

  it.each(["", "not-a-hash  file.tgz", `${"a".repeat(63)}  x.tgz`])("rejects %j", (text) => {
    expect(() => parseChecksumFile(text)).toThrow(/checksum/);
  });
});

describe("sha256File", () => {
  it("hashes a file's contents", async () => {
    const dir = await mkdtemp(join(tmpdir(), "office-hash-"));
    const file = join(dir, "pkg.tgz");
    await writeFile(file, "hello");
    expect(await sha256File(file)).toBe("2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824");
    await rm(dir, { recursive: true, force: true });
  });
});
