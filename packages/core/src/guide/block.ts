import { STANDING_RULES } from "./rules.ts";
import { guideVersionLine } from "./version.ts";

/**
 * The copy-this block: the version line, the shared rules one per line, and the differences the project keeps on
 * purpose ("none" until the owner keeps one). One renderer, so the guide, the card and the computer's block agree.
 */
export function guideBlock(keptDifferences = "none"): string {
  return [
    guideVersionLine(),
    ...STANDING_RULES,
    `Differences kept on purpose by this project: ${keptDifferences}`,
  ].join("\n");
}
