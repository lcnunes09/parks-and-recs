# Proposal: A release row finishes when its release is published

## Why

The release keeper's row in the Threads panel is meant to follow a release from the moment it is asked for to the
moment it is out. Today it never gets there. After a release is published, the row still sits at the Ship step and
still says "Has an answer for you", although there is nothing left to answer. The reason is simple: every other
step finishes when its pull request is merged, and a release has no pull request, so the office has nothing that
tells it the Ship step is done. The row stays in the list for good and the owner has to wonder whether the release
really went out.

The office already knows the answer. The release door records every release it publishes, and it only does so
after GitHub accepted it. This change makes that record finish the row.

## What changes

- **A published release finishes the Ship step.** When the release a row asked for is published, the row's Ship step
  shows as done, the row moves to the Archive by itself, and the Archive says why: "Published v0.17.0".
- **The row is tied to its own release.** A row belongs to the release its thread asked for. When the card opened
  because of that thread's request, the tie is exact. When the card was opened some other way, the office ties a
  publish to a row only when there is exactly one possible row; otherwise it leaves the row where it is rather than
  guess.
- **One source of truth: the release door's own record.** The office does not need to ask GitHub whether the release
  exists. It trusts the record of what it published itself, because that record is written only after GitHub said
  yes, it survives a restart, it works with no internet and it needs no extra access. Reading GitHub
  stays only for the quiet "ready to install" status that already exists.
- **Unfinished releases do not finish the row.** A release that is stopped, put aside with "Not now", only saved as
  a draft, still waiting for the owner to press Release, or refused leaves the row exactly where it is and says so in
  plain words. Nothing is archived on a guess.
- **A published release is finished even while its install file is still being built.** The install status
  ("Published, building the install file…", "Ready: run parks-update") keeps living on the Release card and in the
  Releases table. It does not hold the row open and never brings it back.
- **A new release asked for later brings the work home.** If the same thread, or a later request, asks for another
  release, the row comes back from the Archive in its real state, as any archived work does when its thread speaks
  again. A thread's closing remarks right after publishing do not count as new work.
- **Quiet, like the rest of the Archive.** Finishing a row adds nothing to Needs you, lights no lantern, plays no
  sound and changes no tab count.

## Out of scope

- Publishing, editing or re-running anything on GitHub. The office stays read only here, and pressing Release stays
  the owner's own action.
- Releases published outside the office (by hand on GitHub or from another tool). The office does not see them, so
  it does not finish rows for them.
- Any change to the card, the board, the install status wording, or to what `parks-update` says.
- New screens. The row, the Ship step and the Archive already exist; only the reason line "Published vX" is new
  wording. If the owner wants a new drawing for it, the UX designer is asked first.
- Merging, archiving or deleting anything in GitHub.

## Sign-off points (decided)

The owner agreed to all three recommendations.

1. **The source of truth is the office's own record of what it published,** not a fresh read of GitHub. Decided,
   for the reasons above. The alternative (also reading GitHub to confirm) adds a call and a way to fail and gains
   nothing for releases that went through the door.
2. **Closing remarks do not bring a row back.** News from the thread within 15 minutes after the publish is treated
   as part of finishing the release. Decided, so a thread that says "done" after publishing does not undo the
   Archive. Later news brings it home as usual.
3. **A guess is never made.** When two rows could match one publish and nothing says which, both stay and the office
   says nothing new. Decided: it fails the careful way, as the rest of the office does.
