import { describe, expect, it } from "vitest";
import { addressLine, officePort } from "./office-address.ts";

describe("the office's address after update, restart and rollback (find-the-office-link)", () => {
  it("After an update: names the plain address on the default port and how to get the private link", () => {
    expect(addressLine({})).toBe("Your office: http://localhost:4317/. New browser? Run parks-open.");
  });

  it("Another port: follows OFFICE_PORT, the same setting the office and the health check use", () => {
    expect(officePort({ OFFICE_PORT: "4400" })).toBe(4400);
    expect(addressLine({ OFFICE_PORT: "4400" })).toContain("http://localhost:4400/");
  });

  it("falls back to 4317 for a port the office would refuse", () => {
    for (const raw of ["80", "70000", "abc", "44.5", ""]) expect(officePort({ OFFICE_PORT: raw })).toBe(4317);
  });

  it("No key in the output: the line never holds the office's key, even when it is in the environment", () => {
    const key = "k".repeat(43);
    expect(addressLine({ OFFICE_TOKEN: key, OFFICE_PORT: "4400" })).not.toContain(key);
    expect(addressLine({ OFFICE_TOKEN: key })).not.toContain("#key=");
  });
});
