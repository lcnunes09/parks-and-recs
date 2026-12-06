import type { ChatLine } from "@parks-and-recs/core";

/** One row of the chat log: a single line, or a whole conversation under its place. */
export type ChatItem =
  | { readonly line: ChatLine }
  | { readonly conversation: string; readonly place: string; readonly lines: readonly ChatLine[] };

/**
 * The chat log in rows: each conversation's lines together, where its first line was said, even while another
 * spot talks at the same time. Work lines (and older social lines without a conversation) stay single rows.
 */
export function groupChat(lines: readonly ChatLine[]): ChatItem[] {
  const items: ChatItem[] = [];
  const open = new Map<string, ChatLine[]>();
  for (const line of lines) {
    const { conversation, place } = line;
    if (conversation === undefined || place === undefined) {
      items.push({ line });
      continue;
    }
    const group = open.get(conversation);
    if (group) {
      group.push(line);
      continue;
    }
    const started = [line];
    open.set(conversation, started);
    items.push({ conversation, place, lines: started });
  }
  return items;
}
