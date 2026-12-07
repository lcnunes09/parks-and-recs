import { afterEach, describe, expect, it } from "vitest";
import type { ChatLine } from "@parks-and-recs/core";
import { SqliteChatBook } from "./sqlite-chat-book.ts";

const books: SqliteChatBook[] = [];
afterEach(() => {
  for (const book of books.splice(0)) book.close();
});
const open = () => {
  const book = SqliteChatBook.open(":memory:");
  books.push(book);
  return book;
};
const line = (at: number, text = `line ${String(at)}`): ChatLine => ({
  at,
  from: "builder",
  text,
  kind: "work",
});

describe("SqliteChatBook", () => {
  it("gives back the newest lines, oldest first, as many as asked", () => {
    const book = open();
    for (let at = 1; at <= 5; at += 1) book.add(line(at));

    expect(book.newest(3).map((said) => said.at)).toEqual([3, 4, 5]);
  });

  it("keeps every part of a line", () => {
    const book = open();
    const full: ChatLine = {
      at: 7,
      from: "builder",
      to: "reviewer",
      text: "Coffee?",
      kind: "social",
      project: "parks-and-recs",
      cloud: true,
      fun: true,
      conversation: "cafe-1",
      place: "the café",
    };
    book.add(full);

    expect(book.newest(1)).toEqual([full]);
  });

  it("forgets lines from before a moment, such as yesterday's", () => {
    const book = open();
    book.add(line(1));
    book.add(line(10));
    book.forgetBefore(5);

    expect(book.newest(10).map((said) => said.at)).toEqual([10]);
  });

  it("keeps lines said at the same moment in the order they were said", () => {
    const book = open();
    book.add(line(1, "first"));
    book.add(line(1, "second"));

    expect(book.newest(2).map((said) => said.text)).toEqual(["first", "second"]);
  });
});
