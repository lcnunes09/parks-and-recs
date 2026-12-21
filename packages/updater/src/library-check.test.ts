import { describe, expect, it } from "vitest";
import { librariesMissingMessage, npmVersionProblem, reporterNpmProblem } from "./library-check.ts";

const FIX = "npx -y npm@12.2.3 ci";

describe("npmVersionProblem", () => {
  it("accepts the pinned version and later 12.x versions", () => {
    expect(npmVersionProblem("12.2.3")).toBeUndefined();
    expect(npmVersionProblem("12.9.0")).toBeUndefined();
  });

  it("explains an npm that is too old, with the one fix", () => {
    const message = npmVersionProblem("10.9.9");
    expect(message).toContain("10.9.9");
    expect(message).toContain(FIX);
    expect(message).toContain("never update npm globally");
  });

  it("rejects 13 and later, and a version it cannot read", () => {
    expect(npmVersionProblem("13.0.0")).toContain(FIX);
    expect(npmVersionProblem("13.5.1")).toContain(FIX);
    expect(npmVersionProblem("12.2.2")).toContain(FIX);
    expect(npmVersionProblem(undefined)).toBeUndefined();
    expect(npmVersionProblem("nonsense")).toBeUndefined();
  });
});

describe("librariesMissingMessage", () => {
  it("turns a missing-package error into the plain message", () => {
    const error = Object.assign(new Error("Cannot find package 'esbuild' imported from build.mjs"), {
      code: "ERR_MODULE_NOT_FOUND",
    });
    const message = librariesMissingMessage(error);
    expect(message).toContain("libraries are not installed");
    expect(message).toContain(FIX);
  });

  it("leaves every other error alone", () => {
    expect(librariesMissingMessage(new Error("boom"))).toBeUndefined();
    expect(librariesMissingMessage("text")).toBeUndefined();
  });
});

describe("reporterNpmProblem", () => {
  const old = "npm/10.9.9 node/v22.23.5 linux x64";

  it("checks npm when the person runs the publish command directly", () => {
    const message = reporterNpmProblem({
      npm_config_user_agent: old,
      npm_lifecycle_event: "office:publish-reporter",
    });
    expect(message).toContain("10.9.9");
  });

  it("does not blame npm when the update started the publish: the update's own npm is not the problem", () => {
    expect(
      reporterNpmProblem({ npm_config_user_agent: old, npm_lifecycle_event: "office:update" }),
    ).toBeUndefined();
  });

  it("says nothing when it was not started by npm at all", () => {
    expect(reporterNpmProblem({})).toBeUndefined();
  });
});
