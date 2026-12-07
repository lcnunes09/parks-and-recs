// ESLint "flat config". Rules run on every TypeScript file in the workspaces.
import js from "@eslint/js";
import security from "eslint-plugin-security";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["**/node_modules/**", "**/dist/**", "**/coverage/**", "openspec/**", ".agents/**"] },
  js.configs.recommended,
  // Type-aware rules catch bugs plain linting cannot, such as un-awaited promises.
  ...tseslint.configs.strictTypeChecked,
  security.configs.recommended,
  {
    languageOptions: {
      globals: globals.node,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Allow intentionally unused names when they start with "_" (e.g. destructured-away fields).
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" },
      ],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
    },
  },
  {
    // The office window runs in a browser, not in Node.
    files: ["apps/web/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
  },
  {
    // Tests (and the browser test helper) read fixed files they create; the path is never user input.
    files: ["**/*.test.{ts,tsx}", "apps/web/e2e/**/*.ts"],
    rules: { "security/detect-non-literal-fs-filename": "off" },
  },
  { files: ["**/*.js", "**/*.mjs"], extends: [tseslint.configs.disableTypeChecked] },
);
