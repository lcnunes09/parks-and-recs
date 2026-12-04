import { mkdtemp, mkdir, readlink, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { FileVersionStore } from "./version-store.ts";

let root: string;
let store: FileVersionStore;
/** A fake extractor: creates the version folder instead of unpacking a real archive. */
const fakeExtract = async (_packagePath: string, target: string) => {
  await mkdir(target, { recursive: true });
};

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "office-versions-"));
  store = new FileVersionStore(root, fakeExtract);
});
afterEach(async () => {
  await rm(root, { recursive: true, force: true });
});

describe("FileVersionStore", () => {
  it("starts empty with no current version", async () => {
    expect(await store.installed()).toEqual([]);
    expect(await store.current()).toBeNull();
  });

  it("installs versions and lists them oldest first", async () => {
    await store.install("v1.0.0", "/tmp/a.tgz");
    await store.install("v1.10.0", "/tmp/b.tgz");
    await store.install("v1.2.0", "/tmp/c.tgz");
    expect(await store.installed()).toEqual(["v1.0.0", "v1.2.0", "v1.10.0"]);
  });

  it("activates a version by pointing the current link at it", async () => {
    await store.install("v1.0.0", "/tmp/a.tgz");
    await store.activate("v1.0.0");
    expect(await store.current()).toBe("v1.0.0");
    expect(await readlink(join(root, "current"))).toBe(join("versions", "v1.0.0"));
  });

  it("switches the current link without a moment where it is missing", async () => {
    await store.install("v1.0.0", "/tmp/a.tgz");
    await store.install("v1.1.0", "/tmp/b.tgz");
    await store.activate("v1.0.0");
    await store.activate("v1.1.0");
    expect(await store.current()).toBe("v1.1.0");
  });

  it("removes a version folder", async () => {
    await store.install("v1.0.0", "/tmp/a.tgz");
    await store.remove("v1.0.0");
    expect(await store.installed()).toEqual([]);
  });

  it("never removes the running version", async () => {
    await store.install("v1.0.0", "/tmp/a.tgz");
    await store.activate("v1.0.0");
    await expect(store.remove("v1.0.0")).rejects.toThrow(/running/);
    expect((await stat(join(root, "versions", "v1.0.0"))).isDirectory()).toBe(true);
  });

  it.each(["../evil", "v1.0", "latest", "v1.0.0/../../x", ""])(
    "rejects the unsafe version name %j",
    async (tag) => {
      await expect(store.install(tag, "/tmp/a.tgz")).rejects.toThrow(/version/);
      await expect(store.activate(tag)).rejects.toThrow(/version/);
    },
  );
});
