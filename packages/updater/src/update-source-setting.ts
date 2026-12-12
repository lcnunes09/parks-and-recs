/**
 * The `OFFICE_UPDATE_REPO` line in office.env: which project this computer updates from (work-for-forks-and-clones).
 * The file also holds keys, so it is only edited line by line and always kept readable by you alone.
 */
/* eslint-disable security/detect-non-literal-fs-filename -- the path is inside the owner's own office folder */
import { readFileSync } from "node:fs";
import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { readSetting } from "./cloud-adapters.ts";
import { UPSTREAM_REPO } from "./update-repo.ts";

const NAME = "OFFICE_UPDATE_REPO";

export function readUpdateSetting(officeHome: string): string | undefined {
  try {
    return readSetting(readFileSync(join(officeHome, "office.env"), "utf8"), NAME) || undefined;
  } catch {
    return undefined;
  }
}

/** Makes this computer follow the original project's releases, replacing any earlier choice. */
export async function followOriginalProject(officeHome: string): Promise<void> {
  const file = join(officeHome, "office.env");
  let text = "";
  try {
    text = await readFile(file, "utf8");
  } catch {
    await mkdir(officeHome, { recursive: true });
  }
  const kept = text.split("\n").filter((line) => !line.trim().startsWith(`${NAME}=`));
  const body = kept.join("\n").replace(/\n*$/, "");
  await writeFile(file, `${body === "" ? "" : `${body}\n`}${NAME}=${UPSTREAM_REPO}\n`, { mode: 0o600 });
  await chmod(file, 0o600);
}
