import { describe, expect, it } from "vitest";
import { loadConfig } from "./config.ts";
import { privateLink } from "./open-link.ts";

const KEY = "abcdefghijklmnopqrstuvwxyz0123456789_-AB";
const config = loadConfig({ OFFICE_HOME: "/home/me/.parks-and-recs", OFFICE_PORT: "4400" }, "/unused");

describe("privateLink", () => {
  it("prints the office address with the key after #, which the browser never sends to the server", () => {
    const read = (path: string) => {
      expect(path).toBe("/home/me/.parks-and-recs/office.env");
      return `OFFICE_TOKEN=${KEY}\n`;
    };

    expect(privateLink(config, read)).toBe(`http://localhost:4400/#key=${KEY}`);
  });

  it("explains what to do when the office has never been started", () => {
    const read = () => {
      throw Object.assign(new Error("missing"), { code: "ENOENT" });
    };

    expect(() => privateLink(config, read)).toThrow(/npm run office:start/);
  });

  it("refuses a key file it cannot read a key from", () => {
    expect(() => privateLink(config, () => "nothing here")).toThrow(/key file/);
  });
});
