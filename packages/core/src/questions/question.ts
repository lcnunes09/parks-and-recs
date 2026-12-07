import { looksLikeSecret } from "../events/secret-detector.ts";

/**
 * Answering approvals from the office. A question is what a waiting agent wants to do, shown only in its Needs you
 * entry while it is open. Shared by the hook (which builds it) and the office (which checks it again).
 */

/** The tool name a model question carries (Ask before a bigger model); its preview is the model id. */
export const MODEL_TOOL = "UseModel";

/** The longest preview shown in Needs you. */
export const PREVIEW_LIMIT = 300;
/** Shown instead of a preview that looks like it contains a key or password. */
export const HIDDEN_PREVIEW = "hidden: looks like a secret";

/** The tools whose preview is the file they would change. */
const FILE_TOOLS: ReadonlySet<string> = new Set(["Edit", "Write", "MultiEdit", "NotebookEdit"]);

const field = (input: unknown, key: "command" | "file_path" | "notebook_path"): string | undefined => {
  if (typeof input !== "object" || input === null) return undefined;
  // eslint-disable-next-line security/detect-object-injection -- key is one of three fixed field names
  const value = (input as Record<string, unknown>)[key];
  return typeof value === "string" && value.trim() !== "" ? value : undefined;
};

/** Cuts to the limit and hides anything that looks like a secret. */
export function safePreview(text: string): string {
  const cut = text.length > PREVIEW_LIMIT ? `${text.slice(0, PREVIEW_LIMIT - 1)}…` : text;
  return looksLikeSecret(text) ? HIDDEN_PREVIEW : cut;
}

/**
 * What the agent wants to do, in one short text: the command for Bash, the file for an edit, else the tool's name.
 * Nothing else from the tool's input is read.
 */
export function previewOf(tool: string, input: unknown): string {
  const text =
    tool === "Bash"
      ? field(input, "command")
      : FILE_TOOLS.has(tool)
        ? (field(input, "file_path") ?? field(input, "notebook_path"))
        : undefined;
  return safePreview(text ?? tool);
}

export interface QuestionAsk {
  readonly agentId: string;
  readonly sessionId: string;
  readonly tool: string;
  readonly preview: string;
}

const ID = /^[A-Za-z0-9._:-]{1,128}$/;
const TOOL = /^[A-Za-z0-9_.:-]{1,64}$/;

/** Checks a question sent to the office. Anything unexpected is refused; the preview is checked for secrets again. */
export function parseQuestionAsk(body: unknown): QuestionAsk | undefined {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return undefined;
  const { agentId, sessionId, tool, preview, ...rest } = body as Record<string, unknown>;
  if (Object.keys(rest).length > 0) return undefined;
  if (typeof agentId !== "string" || !ID.test(agentId)) return undefined;
  if (typeof sessionId !== "string" || !ID.test(sessionId)) return undefined;
  if (typeof tool !== "string" || !TOOL.test(tool)) return undefined;
  if (typeof preview !== "string" || preview.length === 0 || preview.length > PREVIEW_LIMIT) return undefined;
  return { agentId, sessionId, tool, preview: safePreview(preview) };
}
