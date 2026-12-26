import { describe, expect, it } from "vitest";
import { isLoopbackUrl } from "./loopback.ts";

describe("isLoopbackUrl", () => {
  it.each([
    "http://127.0.0.1:11434",
    "http://127.5.6.7:11500/v1",
    "http://localhost:11434",
    "http://LOCALHOST:11434",
    "http://[::1]:11434",
  ])("accepts %s (this computer)", (url) => {
    expect(isLoopbackUrl(url)).toBe(true);
  });

  it.each([
    "http://192.168.1.20:11434",
    "http://10.0.0.5",
    "http://8.8.8.8",
    "http://example.com",
    "http://localhost.evil.com",
    "http://127.0.0.1.evil.com",
    "http://0.0.0.0:11434",
    "http://[::]:11434",
    "http://[2001:db8::1]",
    "ftp://127.0.0.1",
    "file:///etc/passwd",
    "http://user:pw@127.0.0.1:11434",
    "not a url",
    "",
  ])("refuses %s", (url) => {
    expect(isLoopbackUrl(url)).toBe(false);
  });
});
