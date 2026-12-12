import { settingOf } from "../relay/relay-collector.ts";

/**
 * Small, pure edits to office.env text. The setup only ever ADDS lines at the end: a key you already have keeps
 * its exact value, and nothing else in the file moves. Writing the result to disk is the caller's job.
 */

export { settingOf };

const skipLine = (name: string): string => `# setup: skipped ${name}`;

const withLine = (text: string, line: string): string =>
  `${text}${text === "" || text.endsWith("\n") ? "" : "\n"}${line}\n`;

/** The text with `NAME=value` added, or unchanged when NAME is already set. */
export function withSetting(text: string, name: string, value: string): string {
  if (/[\r\n]/.test(value)) throw new Error(`The value for ${name} contains a line break.`);
  return settingOf(text, name) === undefined ? withLine(text, `${name}=${value}`) : text;
}

/** True when an earlier run recorded that you chose to skip this key on this computer. */
export const isSkipped = (text: string, name: string): boolean => text.split("\n").includes(skipLine(name));

/** The text with a "skipped" note for NAME, added once. */
export const withSkip = (text: string, name: string): string =>
  isSkipped(text, name) ? text : withLine(text, skipLine(name));

/** The text with `NAME=value` set: replaced when NAME is already there (a changed key), else added at the end. */
export function withReplacedSetting(text: string, name: string, value: string): string {
  if (/[\r\n]/.test(value)) throw new Error(`The value for ${name} contains a line break.`);
  const kept = text.split("\n").filter((line) => !line.trim().startsWith(`${name}=`));
  return withLine(kept.join("\n").replace(/\n*$/, ""), `${name}=${value}`).replace(/^\n/, "");
}
