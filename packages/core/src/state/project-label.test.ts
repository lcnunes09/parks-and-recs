import { describe, expect, it } from "vitest";
import {
  checkProjectName,
  isStatedProjectName,
  OTHER_WORK,
  projectBase,
  projectLabel,
  projectOfSession,
} from "./project-label.ts";

describe("projectBase", () => {
  it("takes the area of an agent when its work has no project name", () => {
    expect(projectBase("unknown", "Email")).toBe("Email");
  });

  it("falls back to the reserved name when there is no area", () => {
    expect(projectBase("unknown", undefined)).toBe("unknown");
  });

  it("never replaces a real project name with the area", () => {
    expect(projectBase("parks-and-recs", "Email")).toBe("parks-and-recs");
  });
});

describe("projectLabel", () => {
  it("says Other work for the reserved name", () => {
    expect(projectLabel("unknown", {})).toBe(OTHER_WORK);
  });

  it("shows a real name as it is", () => {
    expect(projectLabel("parks-and-recs", {})).toBe("parks-and-recs");
  });

  it("prefers the name you gave, for any project including Other work", () => {
    expect(projectLabel("unknown", { unknown: "Taxes" })).toBe("Taxes");
    expect(projectLabel("Email", { Email: "My inbox" })).toBe("My inbox");
  });
});

describe("checkProjectName", () => {
  it("accepts a plain name and trims it", () => {
    expect(checkProjectName("  Taxes ", [])).toEqual({ ok: true, name: "Taxes" });
  });

  it("treats an empty name as clearing the name", () => {
    expect(checkProjectName("   ", [])).toEqual({ ok: true, name: "" });
  });

  it("refuses a name another project already has, ignoring capitals", () => {
    expect(checkProjectName("email", ["Email"])).toEqual({ ok: false, reason: "taken" });
  });

  it("refuses names that are too long or hold odd characters", () => {
    expect(checkProjectName("x".repeat(41), [])).toEqual({ ok: false, reason: "invalid" });
    expect(checkProjectName("<b>Hi</b>", [])).toEqual({ ok: false, reason: "invalid" });
  });
});

describe("projectOfSession (report-project-name-for-every-thread)", () => {
  it("uses the stated name for a thread whose session gave no project", () => {
    expect(projectOfSession("unknown", "Next game")).toBe("Next game");
  });

  it("never renames a project that came from a repository or folder", () => {
    expect(projectOfSession("parks-and-recs", "Other")).toBe("parks-and-recs");
  });

  it("keeps unknown when nothing was stated", () => {
    expect(projectOfSession("unknown", undefined)).toBe("unknown");
  });

  it("puts a stated name before the roster area, and the owner's own name still wins", () => {
    const base = projectBase(projectOfSession("unknown", "Next game"), "Email");
    expect(base).toBe("Next game");
    expect(projectLabel(base, { "Next game": "Games" })).toBe("Games");
    expect(projectLabel(projectOfSession("unknown", undefined), {})).toBe(OTHER_WORK);
  });
});

describe("isStatedProjectName", () => {
  it("accepts a plain name and refuses markup, a long name and the reserved name", () => {
    expect(isStatedProjectName("Next game")).toBe(true);
    for (const bad of ["<x>", "", "a".repeat(41), "unknown", "UNKNOWN", "x\ny"])
      expect(isStatedProjectName(bad)).toBe(false);
  });
});
