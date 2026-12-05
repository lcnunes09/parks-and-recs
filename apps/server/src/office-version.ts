/** Release tags look like v1.2.3, the same rule the updater uses for its folders. */
const RELEASE = /^v\d+\.\d+\.\d+$/;

/**
 * Which release this office is. The updater unpacks each release into a folder named after its tag
 * (`versions/v0.7.0/`), so the folder this code runs from already says it: no extra file to keep in step.
 * Run from a clone of the code, the folder is not a tag, and the office says "dev".
 */
export function officeVersion(root: string): string {
  const folder =
    root
      .split(/[\\/]/)
      .filter((part) => part !== "")
      .at(-1) ?? "";
  return RELEASE.test(folder) ? folder : "dev";
}
