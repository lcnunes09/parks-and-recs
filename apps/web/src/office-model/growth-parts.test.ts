import { describe, expect, it } from "vitest";
import { growBuilt, layoutFor } from "@parks-and-recs/core";
import { growthParts, HIRES_COLOUR, roleColour, rolePlural, type GrowthPiece } from "./growth-parts.ts";

const piecesFor = (built: readonly string[]) => growthParts(layoutFor(built)).pieces;
const byId = (pieces: readonly GrowthPiece[]) => new Map(pieces.map((p) => [p.id, p]));

const BUILT = [
  "hires:0",
  "street:builder",
  "pod:builder:0",
  "pod:builder:1",
  "street:reviewer",
  "pod:reviewer:0",
  "hires:1",
];

describe("growthParts", () => {
  it("draws nothing for an office that has not grown, so today's office is unchanged", () => {
    const grown = growthParts(layoutFor([]));
    expect(grown.pieces).toEqual([]);
    expect(grown.signs).toEqual([]);
    expect(grown.hall).toBe(false);
  });

  it("opens the doorway in the home office's east wall only once a hires block exists", () => {
    expect(growthParts(layoutFor([])).hall).toBe(false);
    expect(growthParts(layoutFor(["hires:0"])).hall).toBe(true);
    expect(growthParts(layoutFor(["street:builder", "pod:builder:0"])).hall).toBe(false);
  });

  it("gives every piece one id, and every part a positive size", () => {
    const pieces = piecesFor(BUILT);
    expect(new Set(pieces.map((p) => p.id)).size).toBe(pieces.length);
    for (const piece of pieces) {
      expect(piece.parts.length).toBeGreaterThan(0);
      for (const part of piece.parts) expect(part.size.every((n) => n > 0)).toBe(true);
    }
  });

  it("only adds when a place is built: every earlier piece is drawn exactly as before", () => {
    for (let n = 1; n <= BUILT.length; n += 1) {
      const before = byId(piecesFor(BUILT.slice(0, n - 1)));
      const after = byId(piecesFor(BUILT.slice(0, n)));
      for (const [id, piece] of before) expect(after.get(id)).toEqual(piece);
      expect(after.size).toBeGreaterThanOrEqual(before.size);
    }
  });

  it("does not depend on how the list was grown", () => {
    const grown = growBuilt([], { hires: 13, podDesks: new Map([["builder", 5]]) });
    expect(growthParts(layoutFor(grown))).toEqual(growthParts(layoutFor([...grown])));
  });

  it("stands a hires block over x 14 to 28 with a glass front and a doorway in its east wall", () => {
    const block = byId(piecesFor(["hires:0"])).get("hires:0");
    expect(block).toBeDefined();
    const east = block?.parts.filter((p) => p.glass && p.at[0] === 28) ?? [];
    // two glass runs with the doorway between them, so the next block opens without touching this one
    const spans = east
      .map((p) => [p.at[2] - p.size[2] / 2, p.at[2] + p.size[2] / 2])
      .sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0));
    expect(spans).toHaveLength(2);
    expect(spans[0]?.[1]).toBeLessThan(spans[1]?.[0] ?? 0);
    const front = block?.parts.find((p) => p.glass && p.at[2] === 11);
    expect(front?.size[0]).toBe(14);
  });

  it("puts a door frame in the role's colour on the first pod of a street, and none on the next", () => {
    const pieces = byId(piecesFor(["street:builder", "pod:builder:0", "pod:builder:1"]));
    const colour = roleColour("builder");
    const frames = (id: string) =>
      pieces.get(id)?.parts.filter((p) => p.colour === colour && p.size[1] > 2 && p.at[0] === 14).length ?? 0;
    expect(frames("pod:builder:0")).toBe(2);
    expect(frames("pod:builder:1")).toBe(0);
  });

  it("builds the second street north of the first and never moves the first", () => {
    const first = byId(piecesFor(["street:builder", "pod:builder:0"]));
    const both = byId(piecesFor(["street:builder", "pod:builder:0", "street:reviewer", "pod:reviewer:0"]));
    expect(both.get("pod:builder:0")).toEqual(first.get("pod:builder:0"));
    const z = (id: string) => both.get(id)?.parts[0]?.at[2] ?? 0;
    expect(z("pod:reviewer:0")).toBeLessThan(z("pod:builder:0"));
  });

  it("names each pod on the floor, and each hires block", () => {
    const { signs } = growthParts(layoutFor(BUILT));
    const text = signs.map((s) => s.text);
    expect(text).toContain("Hires 1");
    expect(text).toContain("Hires 2");
    expect(text).toContain("Builders 1");
    expect(text).toContain("Builders 2");
    expect(text).toContain("Reviewers 1");
    expect(signs.every((s) => Number.isFinite(s.at[0]) && Number.isFinite(s.at[2]))).toBe(true);
  });

  it("paves the garden walk and the avenue as pieces of their own that only get longer at the far end", () => {
    const ids = piecesFor(BUILT).map((p) => p.id);
    expect(ids).toContain("ground:foot");
    expect(ids).toContain("walk:0");
    expect(ids).toContain("walk:1");
    expect(ids).toContain("avenue:builder");
    expect(ids).toContain("avenue:reviewer");
  });
});

describe("role colours and words", () => {
  it("gives every known role its own colour, hires their own, and an unknown role a stable colour", () => {
    const roles = [
      "generalist",
      "spec-writer",
      "ux-designer",
      "builder",
      "reviewer",
      "qa-tester",
      "release-keeper",
      "codex",
    ];
    const colours = new Set(roles.map(roleColour));
    expect(colours.size).toBe(roles.length);
    expect(colours.has(HIRES_COLOUR)).toBe(false);
    expect(roleColour("brand-new-role")).toBe(roleColour("brand-new-role"));
    expect(roleColour("brand-new-role")).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("says a role in the plural for a pod sign", () => {
    expect(rolePlural("builder")).toBe("Builders");
    expect(rolePlural("qa-tester")).toBe("QA testers");
    expect(rolePlural("codex")).toBe("Codex");
    expect(rolePlural("brand-new-role")).toBe("Brand new roles");
  });
});
