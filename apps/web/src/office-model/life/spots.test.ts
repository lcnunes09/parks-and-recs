import { describe, expect, it } from "vitest";
import { hasRoom, placeWords, SPOTS, spotById } from "./spots.ts";

describe("spots", () => {
  it("lists the café, the sofa corner, the game corner and the lakeside park", () => {
    expect(SPOTS.map((spot) => spot.id)).toEqual(["cafe", "sofa", "games", "park"]);
  });

  it("says what each spot fills: coffee, rest, fun and rest by the lake", () => {
    expect(SPOTS.map((spot) => [spot.id, spot.fills])).toEqual([
      ["cafe", "coffee"],
      ["sofa", "energy"],
      ["games", "fun"],
      ["park", "energy"],
    ]);
  });

  it("has one seat for each person a spot can hold, and ping-pong is for exactly two", () => {
    for (const spot of SPOTS) expect(spot.seats).toHaveLength(spot.capacity);
    expect(spotById("games").capacity).toBe(2);
    expect(spotById("games").pose).toBe("play");
  });

  it("only has room while fewer people than its capacity are there", () => {
    const games = spotById("games");

    expect(hasRoom(games, 0)).toBe(true);
    expect(hasRoom(games, 1)).toBe(true);
    expect(hasRoom(games, 2)).toBe(false);
  });

  it('says where someone is in plain words, such as "At the café" or "Walking to the park"', () => {
    expect(placeWords("cafe", false)).toBe("At the café");
    expect(placeWords("park", true)).toBe("Walking to the lakeside park");
    expect(placeWords("desk", false)).toBe("At the desk");
    expect(placeWords("desk", true)).toBe("Walking to the desk");
    expect(placeWords("door", true)).toBe("Walking to the front door");
  });
});
