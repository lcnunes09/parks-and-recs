/* eslint-disable security/detect-non-literal-fs-filename --
   Every path here is built from the office home folder plus a tag that assertTag() has checked. */
import { mkdir, readdir, readlink, rename, rm, symlink } from "node:fs/promises";
import { join } from "node:path";
import type { VersionStore } from "./ports.ts";

/** Only plain release tags are allowed, so a tag can never point outside the versions folder. */
const TAG = /^v(\d+)\.(\d+)\.(\d+)$/;

export function assertTag(tag: string): void {
  if (!TAG.test(tag)) throw new Error("Not a valid version name (expected something like v1.2.3).");
}

function versionParts(tag: string): [number, number, number] {
  const [, major = "0", minor = "0", patch = "0"] = TAG.exec(tag) ?? [];
  return [Number(major), Number(minor), Number(patch)];
}

function compareTags(a: string, b: string): number {
  const [a1, a2, a3] = versionParts(a);
  const [b1, b2, b3] = versionParts(b);
  return a1 - b1 || a2 - b2 || a3 - b3;
}

/** Unpacks a release package into a folder. */
export type Extractor = (packagePath: string, targetDir: string) => Promise<void>;

/**
 * Layout on disk (data lives elsewhere, so updates never touch it):
 *   <root>/versions/v1.0.0/   one folder per installed version
 *   <root>/current            link to the running version's folder
 */
export class FileVersionStore implements VersionStore {
  private readonly root: string;
  private readonly extract: Extractor;
  private readonly versionsDir: string;
  private readonly currentLink: string;

  // Plain fields instead of TypeScript "parameter properties", so Node can run this file directly.
  constructor(root: string, extract: Extractor) {
    this.root = root;
    this.extract = extract;
    this.versionsDir = join(root, "versions");
    this.currentLink = join(root, "current");
  }

  async installed(): Promise<string[]> {
    const entries = await readdir(this.versionsDir).catch(() => [] as string[]);
    return entries.filter((name) => TAG.test(name)).sort(compareTags);
  }

  async current(): Promise<string | null> {
    const target = await readlink(this.currentLink).catch(() => null);
    const tag = target?.split(/[\\/]/).at(-1);
    return tag !== undefined && TAG.test(tag) ? tag : null;
  }

  async install(tag: string, packagePath: string): Promise<void> {
    assertTag(tag);
    const target = join(this.versionsDir, tag);
    await rm(target, { recursive: true, force: true });
    await mkdir(this.versionsDir, { recursive: true });
    await this.extract(packagePath, target);
  }

  /** Creates the new link beside the old one, then renames it over: the switch is atomic. */
  async activate(tag: string): Promise<void> {
    assertTag(tag);
    const temporary = join(this.root, `current.${String(process.pid)}.tmp`);
    await rm(temporary, { force: true });
    await symlink(join("versions", tag), temporary);
    await rename(temporary, this.currentLink);
  }

  async remove(tag: string): Promise<void> {
    assertTag(tag);
    if ((await this.current()) === tag) throw new Error("Refusing to remove the running version.");
    await rm(join(this.versionsDir, tag), { recursive: true, force: true });
  }
}
