/*
 * Whether the rules a project (or one thread) last read are the current ones (change
 * `projects-fetch-rules-themselves`, decision 9). Pure and small so the Connections card, the thread rows and the
 * server all answer from this one function. The version is the guide version; what a thread reports is its own claim.
 */

export type RulesStatus =
  | { readonly kind: "current"; readonly version: number }
  | { readonly kind: "behind"; readonly version: number; readonly by: number }
  | { readonly kind: "unread" };

/** `read` is the newest version reported, or nothing; `current` is this office's guide version. */
export function rulesStatus(read: number | undefined, current: number): RulesStatus {
  if (read === undefined) return { kind: "unread" };
  if (read >= current) return { kind: "current", version: read };
  return { kind: "behind", version: read, by: current - read };
}
