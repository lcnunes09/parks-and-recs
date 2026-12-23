/** The reserved project name for work with no sensible name (the hook reports it for home and system folders). */
export const UNKNOWN_PROJECT = "unknown";

/** What the office calls work that has no project name of its own. */
export const OTHER_WORK = "Other work";

/** Names you gave projects, by the project's own name (the office keeps them for every window). */
export type ProjectNames = Readonly<Record<string, string>>;

/**
 * The name the office gives a piece of work before you rename anything: the project the session reported, or, when
 * it reported none (`unknown`), the area its agent works in, such as "Email" for the inbox manager.
 */
export function projectBase(reported: string, area: string | undefined): string {
  return reported === UNKNOWN_PROJECT && area !== undefined ? area : reported;
}

/** What every screen shows for a project: your own name for it, else the office's ("Other work" for `unknown`). */
export function projectLabel(base: string, names: ProjectNames): string {
  const own = Object.entries(names).find(([project]) => project === base)?.[1];
  if (own !== undefined && own !== "") return own;
  return base === UNKNOWN_PROJECT ? OTHER_WORK : base;
}

export const MAX_PROJECT_NAME = 40;
const NAME_SHAPE = /^[\p{L}\p{N}][\p{L}\p{N} ._:-]*$/u;

export type NameCheck =
  { readonly ok: true; readonly name: string } | { readonly ok: false; readonly reason: "invalid" | "taken" };

/**
 * Whether you may give a project this name. Empty clears your name. `taken` holds what the other projects are
 * called now; two projects never share a name (capitals aside). Only letters, digits, spaces and . _ : - are
 * allowed, so a name can never carry markup.
 */
export function checkProjectName(input: string, taken: readonly string[]): NameCheck {
  const name = input.trim();
  if (name === "") return { ok: true, name: "" };
  if (name.length > MAX_PROJECT_NAME || !NAME_SHAPE.test(name)) return { ok: false, reason: "invalid" };
  if (taken.some((other) => other.toLowerCase() === name.toLowerCase()))
    return { ok: false, reason: "taken" };
  return { ok: true, name };
}

/** Whether a thread may state this as its project name: a plain name the owner could use, never the reserved name. */
export function isStatedProjectName(text: string): boolean {
  const checked = checkProjectName(text, []);
  return checked.ok && checked.name !== "" && checked.name.toLowerCase() !== UNKNOWN_PROJECT;
}

/**
 * The project a session shows under (report-project-name-for-every-thread): the name the thread stated when its
 * session gave none (`unknown`), else the project the session reported. A project named from a repository or folder
 * is never renamed by a stated name, so pasted text cannot rename a repository thread.
 */
export function projectOfSession(reported: string, stated: string | undefined): string {
  return reported === UNKNOWN_PROJECT && stated !== undefined ? stated : reported;
}
