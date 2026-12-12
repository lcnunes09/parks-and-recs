import { join } from "node:path";
import type { SetupStep, SetupSystem } from "./setup-system.ts";

const START = "# >>> parks-and-recs >>>";
const END = "# <<< parks-and-recs <<<";

/** The file your login shell reads for new terminals, or undefined for a shell the setup doesn't know. */
export function shellFileFor(
  system: Pick<SetupSystem, "shell" | "platform" | "homeDir">,
): string | undefined {
  const shell = system.shell.split("/").pop();
  if (shell === "zsh") return join(system.homeDir, ".zshrc");
  // A Mac's Terminal opens login shells, which read .bash_profile rather than .bashrc.
  if (shell === "bash")
    return join(system.homeDir, system.platform === "darwin" ? ".bash_profile" : ".bashrc");
  return undefined;
}

/** The marked block with `parks-update` and `parks-open`. The markers let a later run replace it in place. */
export function helpersBlock(repoDir: string): string {
  // The folder is written inside double quotes, so refuse anything that could end the quotes or run a command.
  if (/["$`\\\r\n]/.test(repoDir))
    throw new Error(`The project folder's name has a character a shell would read as code: ${repoDir}`);
  return [
    START,
    // One short line: the update steps themselves are fetched from GitHub's main each time (see launcher.ts), so
    // this line works from any branch and never needs another change. `git fetch` never touches your files.
    `parks-update() { local s; cd "${repoDir}" || return 1; git fetch -q origin main || { echo "Could not reach GitHub, so nothing was changed. Check your connection and run parks-update again."; return 1; }; s=$(git show origin/main:packages/updater/src/launcher.ts) || { echo "The update steps were not found on GitHub's main, so nothing was changed."; return 1; }; printf '%s\\n' "$s" | node --input-type=module-typescript - "$PWD"; }`,
    `parks-open() { (cd "${repoDir}" && npm run --silent office:open); }`,
    END,
  ].join("\n");
}

/** Replaces our block when it is there, or adds it at the end. Your own lines are never touched. */
export function withHelpers(text: string, block: string): string {
  const start = text.indexOf(START);
  const end = text.indexOf(END, start);
  if (start !== -1 && end !== -1) return text.slice(0, start) + block + text.slice(end + END.length);
  return `${text}${text === "" || text.endsWith("\n") ? "" : "\n"}${text === "" ? "" : "\n"}${block}\n`;
}

/** `parks-update` and `parks-open` in your shell's settings (zsh or bash). */
export const shellHelpersStep: SetupStep = {
  name: "parks-update and parks-open",
  run({ system }) {
    const name = this.name;
    const file = shellFileFor(system);
    if (file === undefined)
      return Promise.resolve([
        { name, status: "needs_you", note: `add them by hand for ${system.shell} (see docs/install.md)` },
      ]);
    const current = system.readFile(file) ?? "";
    const next = withHelpers(current, helpersBlock(system.repoDir));
    if (next === current) return Promise.resolve([{ name, status: "already" }]);
    system.writeFile(file, next);
    return Promise.resolve([{ name, status: "done", note: `in ${file}; open a new terminal to use them` }]);
  },
};
