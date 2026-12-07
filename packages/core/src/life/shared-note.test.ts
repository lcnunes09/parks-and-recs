import { describe, expect, it } from "vitest";
import { checkWalk, parseLifeNote } from "./shared-note.ts";

const AT = 1_765_000_000_000;

describe("checkWalk (your walk, from a window or another computer)", () => {
  it("takes a point on the grounds or one of your places", () => {
    expect(checkWalk({ to: { x: 2, z: -3 } })).toEqual({ to: { x: 2, z: -3 } });
    expect(checkWalk({ place: "cafe" })).toEqual({ place: "cafe" });
  });

  it("refuses a point off the grounds, a made-up place and anything that is not plain numbers", () => {
    expect(checkWalk({ to: { x: 500, z: 0 } })).toBeUndefined();
    expect(checkWalk({ to: { x: Number.NaN, z: 0 } })).toBeUndefined();
    expect(checkWalk({ to: { x: "1", z: 0 } })).toBeUndefined();
    expect(checkWalk({ to: null })).toBeUndefined();
    expect(checkWalk({ place: "roof" })).toBeUndefined();
    expect(checkWalk({ place: "toString" })).toBeUndefined();
    expect(checkWalk({})).toBeUndefined();
  });
});

describe("parseLifeNote (what one computer shares about life with the others)", () => {
  it("Two computers: a walk travels as the same input every office plays", () => {
    expect(parseLifeNote({ kind: "walk", at: AT, id: "walk:Ahsoka:1", place: "games" })).toEqual({
      kind: "walk",
      at: AT,
      id: "walk:Ahsoka:1",
      place: "games",
    });
    expect(parseLifeNote({ kind: "walk", at: AT, id: "walk:2", to: { x: 1, z: 1 } })).toEqual({
      kind: "walk",
      at: AT,
      id: "walk:2",
      to: { x: 1, z: 1 },
    });
  });

  it("One key, two screens: a meeting's fun-token lines travel with their spot, trimmed", () => {
    const note = {
      kind: "lines",
      at: AT,
      id: "lines:cafe:1",
      spot: "cafe",
      lines: [
        { speaker: "iris", text: " Coffee first? " },
        { speaker: "sam", text: "Always." },
      ],
    };
    expect(parseLifeNote(note)).toEqual({
      ...note,
      lines: [
        { speaker: "iris", text: "Coffee first?" },
        { speaker: "sam", text: "Always." },
      ],
    });
  });

  it("an invite's one line travels with who says it", () => {
    expect(
      parseLifeNote({ kind: "invite", at: AT, id: "invite:1", speaker: "leo", text: "Ping-pong?" }),
    ).toEqual({ kind: "invite", at: AT, id: "invite:1", speaker: "leo", text: "Ping-pong?" });
  });

  it("keeps only the fields it knows, so nothing else rides along", () => {
    expect(parseLifeNote({ kind: "walk", at: AT, id: "w", place: "desk", topic: "secret plans" })).toEqual({
      kind: "walk",
      at: AT,
      id: "w",
      place: "desk",
    });
  });

  it("refuses a line that is too long, on two lines, looks like a secret, or has a strange speaker", () => {
    const lines = (text: string, speaker = "iris") => ({
      kind: "lines",
      at: AT,
      id: "l",
      spot: "cafe",
      lines: [
        { speaker, text },
        { speaker: "sam", text: "Sure." },
      ],
    });
    expect(parseLifeNote(lines("x".repeat(81)))).toBeUndefined();
    expect(parseLifeNote(lines("one\ntwo"))).toBeUndefined();
    expect(
      parseLifeNote(lines("my key is sk-ant-api03-abcdefghijklmnopqrstuvwxyz0123456789")),
    ).toBeUndefined();
    expect(parseLifeNote(lines("Hi", "rm -rf /"))).toBeUndefined();
    expect(parseLifeNote(lines(""))).toBeUndefined();
  });

  it("refuses a meeting with too few or too many lines, or at a spot that does not exist", () => {
    const said = { speaker: "iris", text: "Hi." };
    const meeting = (spot: string, lines: unknown[]) => ({ kind: "lines", at: AT, id: "l", spot, lines });
    expect(parseLifeNote(meeting("cafe", [said]))).toBeUndefined();
    expect(parseLifeNote(meeting("cafe", [said, said, said, said, said]))).toBeUndefined();
    expect(parseLifeNote(meeting("roof", [said, said]))).toBeUndefined();
    expect(parseLifeNote(meeting("cafe", [said, "Hi"]))).toBeUndefined();
    expect(parseLifeNote({ kind: "lines", at: AT, id: "l", spot: "cafe" })).toBeUndefined();
  });

  it("refuses anything without a proper time and id, and every other kind (status comes from work notes)", () => {
    const walk = { kind: "walk", place: "cafe" };
    expect(parseLifeNote({ ...walk, at: -1, id: "w" })).toBeUndefined();
    expect(parseLifeNote({ ...walk, at: 1.5, id: "w" })).toBeUndefined();
    expect(parseLifeNote({ ...walk, at: AT })).toBeUndefined();
    expect(parseLifeNote({ ...walk, at: AT, id: "" })).toBeUndefined();
    expect(parseLifeNote({ ...walk, at: AT, id: "x".repeat(81) })).toBeUndefined();
    expect(parseLifeNote({ ...walk, at: AT, id: "has space" })).toBeUndefined();
    expect(parseLifeNote({ kind: "status", at: AT, id: "s", agentId: "leo", state: "idle" })).toBeUndefined();
    expect(parseLifeNote({ kind: "invite", at: AT, id: "i", speaker: "leo" })).toBeUndefined();
    expect(parseLifeNote("walk")).toBeUndefined();
    expect(parseLifeNote(null)).toBeUndefined();
    expect(parseLifeNote([])).toBeUndefined();
  });
});
