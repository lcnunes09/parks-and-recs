// Builds the single-file cloud reporter (one-teammate-per-thread) and prints its checksum.
//   node scripts/build-reporter-bundle.mjs [outfile]
// Output: dist/reporter/parks-reporter.mjs (default) and, beside it, the same name + ".sha256".
// The team's helper definitions and the roster are carried inside the file, so a cloud computer in any repository
// runs it with nothing but Node. esbuild is already installed through wrangler; making it a pinned dev dependency
// of this repository is the owner's sign-off (CLAUDE.md: no new dependency without it).
/* eslint-disable security/detect-non-literal-fs-filename -- paths are inside this repository and the owner's own office folder */
import { createHash } from "node:crypto";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { librariesMissingMessage } from "../packages/updater/src/library-check.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const out = resolve(process.argv[2] ?? join(root, "dist", "reporter", "parks-reporter.mjs"));

const { build } = await import("esbuild").catch((error) => {
  console.error(librariesMissingMessage(error) ?? (error instanceof Error ? error.message : String(error)));
  process.exit(1);
});

const agentsDir = join(root, "team", "agents");
const agents = Object.fromEntries(
  readdirSync(agentsDir)
    .filter((name) => /^[a-z0-9][a-z0-9-]*\.md$/.test(name))
    .sort()
    .map((name) => [name, readFileSync(join(agentsDir, name), "utf8")]),
);
const roster = readFileSync(join(root, "team", "roster.yaml"), "utf8");

mkdirSync(dirname(out), { recursive: true });
await build({
  entryPoints: [join(root, "packages", "hooks", "src", "cloud-bundle.ts")],
  outfile: out,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node22",
  // Some bundled packages use require(); give them one.
  banner: {
    js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);",
  },
  define: { __TEAM__: JSON.stringify({ roster, agents }) },
  minify: true,
  legalComments: "none",
  logLevel: "warning",
});

const hash = createHash("sha256").update(readFileSync(out)).digest("hex");
writeFileSync(`${out}.sha256`, `${hash}  ${out.split("/").at(-1)}\n`);
console.log(hash);
