<!-- Title: Conventional Commit style, e.g. "feat(core): parse and validate agent events" -->

## Summary

<!-- The smallest picture that makes the change clear: a table, file tree, flow or diagram. -->

**Why:** <!-- one or two sentences -->

**OpenSpec change:** <!-- link to openspec/changes/<name>/ (or "none: docs/chore only") -->

## Evidence

<!-- Exact commands and results, e.g. "npm test: 42 passed". For UI, a screenshot or recording. -->

## Risk and rollback

- Door: <!-- two-way (a plain revert fully undoes it) | one-way (say why) -->
- Blast radius: <!-- none | module | service | data | users -->

## Checklist

- [ ] Small and focused: one change, reviewable in about 15 minutes
- [ ] Tests written first; every touched spec scenario has a test
- [ ] `npm test`, `npm run typecheck` and `npm run spec:validate` pass
- [ ] No secrets; untrusted input validated; nothing sensitive logged or stored
- [ ] New dependencies named here and pinned (needs owner sign-off)
- [ ] Docs updated where behaviour or setup changed
- [ ] Screen changes: the CI "design-shots" screenshots match the approved prototype in `docs/design/`
      (differences named here, never silent)
