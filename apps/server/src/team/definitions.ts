import { readFileSync } from "node:fs";

/** Plain file names only, such as "builder.md": no folders, no "..". Core's `definitionFile` checks the same. */
const PLAIN_FILE = /^[a-z0-9][a-z0-9-]{0,63}\.md$/;

/**
 * Reads agent definitions (harness in the office) from one folder, `team/agents/`. Core only asks for plain file
 * names, and this checks again, so nothing outside that folder can ever be read. A missing or unreadable file
 * is answered with nothing: the card then shows the defaults.
 */
export function definitionReader(agentsFolder: URL): (file: string) => string | undefined {
  return (file) => {
    if (!PLAIN_FILE.test(file)) return undefined;
    try {
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- a checked plain name in a fixed folder
      return readFileSync(new URL(file, agentsFolder), "utf8");
    } catch {
      return undefined;
    }
  };
}
