# Design

`packages/updater/src/pinned-npm.ts` holds the pinned version, `pinnedNpm(args)` (runs `npx -y npm@<pin> ...`),
`engineProblemHint(error)` (recognises EBADENGINE in the message or stderr) and `installReleaseDependencies`
(`ci --omit=dev --ignore-scripts`, then `rebuild` of the native packages, both through the pinned npm).
`tarExtractor`, the automatic update's install step and the "stuck" help text use it.

`launcher.ts` keeps its own literal on purpose: it is piped into node straight from GitHub and may only import
Node's own modules. `office-steps.ts` and `join-files.ts` live in other packages and are left alone.

Tests: `pinned-npm.test.ts` runs the install against a fake computer whose own `npm` always fails the engine
check; it passes only because the real `npm` is never called.
