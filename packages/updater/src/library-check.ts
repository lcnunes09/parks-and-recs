/**
 * Plain messages for "the libraries are not installed for this project's npm" (friendly-npm-error).
 *
 * The project needs npm 12.2.3 up to (not including) 13. On a computer whose system npm is older, `npm ci` stops and
 * installs nothing, and the next command then fails with a long stack trace about a missing package. These helpers turn
 * both cases into one short message with the one command that fixes it. No network, no file access: pure text logic.
 */
const FIX = "npx -y npm@12.2.3 ci";
const HOW =
  `Run this once in the project folder, then try again: ${FIX} ` +
  "(never update npm globally; parks-update does this install for you).";

/** Reads "major.minor.patch" from an npm version string; undefined when it cannot be read. */
function parse(version: string | undefined): [number, number, number] | undefined {
  const match = /^(\d+)\.(\d+)\.(\d+)/.exec(version ?? "");
  return match === null ? undefined : [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** A message when npm is outside >=12.2.3 <13; undefined when it fits or the version is unknown (nothing is claimed). */
export function npmVersionProblem(version: string | undefined): string | undefined {
  const parts = parse(version);
  if (parts === undefined) return undefined;
  const [major, minor, patch] = parts;
  const fits = major === 12 && (minor > 2 || (minor === 2 && patch >= 3));
  if (fits) return undefined;
  return `This project needs npm 12.2.3 or later 12.x, but this computer has npm ${version}. ${HOW}`;
}

/** A message when the error is a missing package (ERR_MODULE_NOT_FOUND); undefined for every other error. */
export function librariesMissingMessage(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  const text = error instanceof Error ? error.message : "";
  if (code !== "ERR_MODULE_NOT_FOUND" && !/ERR_MODULE_NOT_FOUND/.test(text)) return undefined;
  return `The libraries are not installed for this version of the project. ${HOW}`;
}

/**
 * The npm check for the reporter publish script. npm tells every program it starts which npm started it, and that
 * answer is passed on to programs those start in turn. The update runs under the computer's own npm, so a publish
 * started by the update would be blamed for an npm that has nothing to do with it. The check only applies when the
 * person ran the publish command itself.
 */
export function reporterNpmProblem(env: Readonly<Record<string, string | undefined>>): string | undefined {
  if (env.npm_lifecycle_event !== "office:publish-reporter") return undefined;
  return npmVersionProblem(/\bnpm\/(\S+)/.exec(env.npm_config_user_agent ?? "")?.[1]);
}
