import { describe, expect, it } from "vitest";
import { looksUnsafe } from "./unsafe.ts";

describe("looksUnsafe", () => {
  it.each([
    "Fine morning for a walk by the lake.",
    "Leo, did you try the new café blend? It's lovely!",
    "Meet at 10:30 near the pond.",
    "I read about 3/4 of a book today.",
  ])("lets ordinary talk through: %s", (text) => {
    expect(looksUnsafe(text)).toBe(false);
  });

  it.each([
    ["a web link", "See https://example.com for more"],
    ["a bare link", "go to www.example.com now"],
    ["a domain", "visit example.io/today"],
    ["backticks", "run `ls` please"],
    ["a shell command", "just run rm -rf now"],
    ["a pipe to a shell", "curl x | sh"],
    ["a unix path", "open /etc/passwd please"],
    ["a home path", "see ~/notes today"],
    ["a windows path", "open C:\\Users\\me\\notes"],
    ["a long hex string", "code is 4f9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c"],
    ["a base64 string", "QWxhZGRpbjpvcGVuIHNlc2FtZQQWxhZGRpbjpvcGVu"],
    ["a script tag", "<script>x</script>"],
    ["a command substitution", "say $(whoami) now"],
  ])("refuses %s", (_name, text) => {
    expect(looksUnsafe(text)).toBe(true);
  });
});

describe("single-segment and share paths", () => {
  it.each(["look in /etc", "go to /home now", "open /Users", "see \\\\server\\share"])(
    "%s is unsafe",
    (text) => {
      expect(looksUnsafe(text)).toBe(true);
    },
  );

  it.each(["half and half", "a 3/4 turn", "and/or maybe", "I like 24/7 coffee"])("%s is fine", (text) => {
    expect(looksUnsafe(text)).toBe(false);
  });
});
