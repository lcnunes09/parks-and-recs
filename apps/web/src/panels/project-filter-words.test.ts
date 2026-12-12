import { describe, expect, it } from "vitest";
import { projectFilterWords } from "./project-filter-words.ts";

const groups = [
  { project: "parks", name: "Parks" },
  { project: "lake", name: "Lakeshore" },
  { project: "web", name: "Website" },
];

describe("projectFilterWords: the words the Threads panel's project pill and Chat's note both use", () => {
  it("says All projects when nothing is chosen, or every project is", () => {
    expect(projectFilterWords([], groups)).toBe("All projects");
    expect(projectFilterWords(["parks", "lake", "web"], groups)).toBe("All projects");
  });

  it("names the one project chosen", () => {
    expect(projectFilterWords(["lake"], groups)).toBe("Lakeshore");
  });

  it("counts several chosen projects", () => {
    expect(projectFilterWords(["parks", "web"], groups)).toBe("2 projects");
  });

  it("falls back to 1 project when the chosen one is not in the list", () => {
    expect(projectFilterWords(["gone"], groups)).toBe("1 project");
  });
});
