import { describe, expect, it } from "vitest";
import { rosaSettings } from "./rosa-setup.ts";

describe("Rosa's settings in office.env (spec: A project is connected before anything is released in it)", () => {
  const env = [
    "ROSA_GITHUB_APP_ID=123456",
    "ROSA_GITHUB_APP_KEY_FILE=/home/me/.parks-and-recs/rosa.pem",
    "ROSA_RELEASE_REPOS=o/r, o/second",
  ].join("\n");

  it("reads the App number, the key file and the projects she may release", () => {
    expect(rosaSettings(env)).toEqual({
      appId: "123456",
      keyFile: "/home/me/.parks-and-recs/rosa.pem",
      repos: ["o/r", "o/second"],
    });
  });

  it("is off unless the App number and the key file are there", () => {
    expect(rosaSettings("ROSA_GITHUB_APP_ID=1")).toBeUndefined();
    expect(rosaSettings("ROSA_GITHUB_APP_KEY_FILE=/k.pem")).toBeUndefined();
  });

  it("opens with an empty list when no projects are named, because the office adds them itself", () => {
    expect(rosaSettings(env.replace("ROSA_RELEASE_REPOS=o/r, o/second", ""))?.repos).toEqual([]);
    expect(rosaSettings(env.replace("o/r, o/second", "../etc"))?.repos).toEqual([]);
  });

  it("drops names that are not plain owner/name and refuses a bad App number", () => {
    expect(rosaSettings(env.replace("o/second", "../etc"))?.repos).toEqual(["o/r"]);
    expect(rosaSettings(env.replace("123456", "abc"))).toBeUndefined();
  });
});
