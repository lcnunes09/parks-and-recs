import { describe, expect, it } from "vitest";
import { HIDDEN_PREVIEW, parseQuestionAsk, PREVIEW_LIMIT, previewOf, safePreview } from "./question.ts";

describe("previewOf", () => {
  it("shows the command for Bash and the file for an edit, nothing else from the input", () => {
    expect(previewOf("Bash", { command: "npm test", description: "Run the tests" })).toBe("npm test");
    expect(previewOf("Edit", { file_path: "/repo/src/a.ts", old_string: "x", new_string: "y" })).toBe(
      "/repo/src/a.ts",
    );
    expect(previewOf("NotebookEdit", { notebook_path: "/repo/n.ipynb" })).toBe("/repo/n.ipynb");
    expect(previewOf("WebFetch", { url: "https://example.com/?q=private" })).toBe("WebFetch");
    expect(previewOf("Bash", "not an object")).toBe("Bash");
    expect(previewOf("Bash", { command: "  " })).toBe("Bash");
  });

  it("cuts a long command and hides one that looks like a secret", () => {
    const long = previewOf("Bash", { command: "echo ".repeat(100) });
    expect(long).toHaveLength(PREVIEW_LIMIT);
    expect(long.endsWith("…")).toBe(true);
    expect(
      previewOf("Bash", { command: "curl -H 'Authorization: Bearer ghp_abcdefghijklmnopqrstuvwxyz0123'" }),
    ).toBe(HIDDEN_PREVIEW);
    expect(safePreview("npm run build")).toBe("npm run build");
  });
});

describe("parseQuestionAsk", () => {
  const ask = { agentId: "builder", sessionId: "s-1", tool: "Bash", preview: "npm test" };

  it("takes a well-formed question", () => {
    expect(parseQuestionAsk(ask)).toEqual(ask);
  });

  it("refuses anything unexpected", () => {
    for (const bad of [
      null,
      [],
      "x",
      { ...ask, extra: 1 },
      { ...ask, agentId: "bad id" },
      { ...ask, sessionId: "" },
      { ...ask, tool: "Bash; rm" },
      { ...ask, preview: "" },
      { ...ask, preview: "x".repeat(PREVIEW_LIMIT + 1) },
      { ...ask, preview: 3 },
    ]) {
      expect(parseQuestionAsk(bad)).toBeUndefined();
    }
  });

  it("checks the preview for secrets again", () => {
    expect(
      parseQuestionAsk({ ...ask, preview: "export KEY=sk-ant-api03-abcdefghijklmnopqrstuvwxyz" })?.preview,
    ).toBe(HIDDEN_PREVIEW);
  });
});
