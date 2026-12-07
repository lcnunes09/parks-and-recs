import { describe, expect, it } from "vitest";
import { FACES, faceFor, faceParts } from "./faces.ts";
import { MOODS } from "@parks-and-recs/core";

describe("FACES", () => {
  it("has one face per mood", () => {
    expect(Object.keys(FACES).sort()).toEqual([...MOODS].sort());
  });

  it("gives each mood the look the proposal describes", () => {
    expect(faceFor("happy").mouth).toBe("smile");
    expect(faceFor("proud").mouth).toBe("grin");
    expect(faceFor("tired").eyes).toBe("half");
    expect(faceFor("worried").brows).toBe("raised");
    expect(faceFor("hungry").mouth).toBe("o");
    expect(faceFor("bored").eyes).toBe("aside");
    expect(faceFor("focused")).toEqual({ eyes: "open", brows: "lowered", mouth: "flat" });
  });

  it("never shows a sad flat line by default", () => {
    const flat = Object.entries(FACES).filter(([, face]) => face.mouth === "flat");
    expect(flat.map(([mood]) => mood)).toEqual(["focused"]);
  });
});

describe("faceParts", () => {
  const mouth = (mood: Parameters<typeof faceFor>[0]) =>
    faceParts(faceFor(mood)).filter((part) => part.paint === "mouth");

  it("Tired: half-closed eyes have a lid over each eye, in front of the pupil", () => {
    const lids = faceParts(faceFor("tired")).filter((part) => part.paint === "lid");
    const pupil = faceParts(faceFor("tired")).find((part) => part.paint === "pupil");

    expect(lids).toHaveLength(2);
    expect(lids[0]?.depth).toBeGreaterThan(pupil?.depth ?? Infinity);
  });

  it("A smile curves up: its corners sit higher than its middle", () => {
    const [middle, left, right] = mouth("happy");
    expect(left?.y).toBeGreaterThan(middle?.y ?? 0);
    expect(right?.y).toBeGreaterThan(middle?.y ?? 0);
  });

  it("Worried: the corners turn down and the brows go up", () => {
    const [middle, left] = mouth("worried");
    expect(left?.y).toBeLessThan(middle?.y ?? 0);
    const brow = (mood: Parameters<typeof faceFor>[0]) =>
      faceParts(faceFor(mood)).find((p) => p.paint === "brow")?.y;
    expect(brow("worried")).toBeGreaterThan(brow("happy") ?? 0);
    expect(brow("focused")).toBeLessThan(brow("happy") ?? 0);
  });

  it("Bored: the pupils look to one side", () => {
    const pupils = (mood: Parameters<typeof faceFor>[0]) =>
      faceParts(faceFor(mood))
        .filter((p) => p.paint === "pupil")
        .map((p) => p.x);
    expect(pupils("bored")).not.toEqual(pupils("happy"));
  });
});
