/**
 * The one place that decides how the updater calls npm.
 *
 * The project requires one exact npm line (see "engines" in package.json). The npm that came with the
 * computer is often older and cannot be updated without admin rights, so every npm step borrows the
 * pinned version through `npx -y npm@<version>` for that single run. Nothing is installed globally.
 */
export const PINNED_NPM = "npm@12.2.3";

/** Runs one program with an argument list (never a shell string). */
export type CommandRunner = (command: string, args: string[], options?: { cwd?: string }) => Promise<unknown>;

/** The program and arguments that run `npm <args>` with the pinned npm. */
export function pinnedNpm(args: readonly string[]): { command: string; args: string[] } {
  return { command: "npx", args: ["-y", PINNED_NPM, ...args] };
}

/** Packages whose install script is allowed to run, because they build native code the office needs. */
export const NATIVE_PACKAGES = ["better-sqlite3"] as const;

/** A plain-language message when npm refused because the computer's npm or node is the wrong version. */
export function engineProblemHint(error: unknown): string | undefined {
  if (!(error instanceof Error)) return undefined;
  const stderr = (error as { stderr?: unknown }).stderr;
  const text = `${error.message} ${typeof stderr === "string" ? stderr : ""}`;
  if (!text.includes("EBADENGINE")) return undefined;
  return (
    "The install stopped because this computer's npm or node is not the version the office needs. " +
    "Nothing needs to be changed on the computer itself. Run this one command in the project folder, then run parks-update again: " +
    `npx -y ${PINNED_NPM} ci`
  );
}

/** Installs a downloaded release's runtime libraries exactly as locked, always with the pinned npm. */
export async function installReleaseDependencies(run: CommandRunner, targetDir: string): Promise<void> {
  const steps = [
    ["ci", "--omit=dev", "--ignore-scripts"],
    ["rebuild", ...NATIVE_PACKAGES],
  ];
  try {
    for (const step of steps) {
      const { command, args } = pinnedNpm(step);
      await run(command, args, { cwd: targetDir });
    }
  } catch (error) {
    const hint = engineProblemHint(error);
    if (hint === undefined) throw error;
    throw new Error(hint, { cause: error });
  }
}
