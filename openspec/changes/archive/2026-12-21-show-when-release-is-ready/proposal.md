# Proposal

## Why

After you press Release, the release exists on GitHub straight away, but the file that `parks-update` installs
is attached a few minutes later, by a build that takes about three minutes. Nothing in the office says so. If you
run `parks-update` in that gap, it stops with a message that asks you to re-run the Release workflow. That message
sounds like something broke, when in fact nothing is wrong and the right move is simply to wait. The only way to
know the moment is safe is to ask someone.

## What Changes

- **One quiet status per release.** After a release is published, the office shows one of four plain statuses:
  "Published, building the install file…", "Ready: run parks-update", "The install file did not appear" (the
  build did not finish) and "Installed on" followed by this computer's own name.
- **Where you see it.** On the Release card once it is done, and in the "Last release" column of the Releases
  table in the Control tower. Both always say the same thing.
- **The office keeps looking by itself.** It reads the release on GitHub (read only) every little while after a
  publish and moves the status along when the install file and its checksum are both there. You do nothing.
- **It never nags.** The status never counts in Needs you, never lights the lantern, never makes a sound and never
  adds to the tab count. It is information, like the rest of the Releases table.
- **`parks-update` explains the gap.** When it finds the install file is not attached yet, it says "The install
  file is still being built, try again in a few minutes." It only talks about re-running the Release workflow when
  the build really did not finish, and then it says what to do in plain steps.
- **Edge cases covered.** Build failed or never finished, release already installed, no internet, a newer
  release arriving, and only one of the two files being there.

## Decided in the drawing

The drawing (section 16 of the Team Area Threads page) adds: one icon per status so colour is never the only clue,
soft green for ready and installed, and everything else slate. Until the owner answers, the recommended choices
stand: the computer's own name in "Installed on …", no Copy button for the command, Check again from minute 20,
and green for ready.

## Out of scope

- Pushing a notification or playing a sound when a release becomes ready (see sign-off 2).
- Re-running the build from the office. The office stays read only here; Rosa still only tags and publishes.
- Any change to how a release is approved, published or installed, and any change to the Release workflow.
- The release board's History list (it keeps showing the version and date only).
- Showing the status for releases of projects other than the ones Rosa may release.

## Sign-off points

1. **How a failed build is noticed.** Recommended: when the install file has not appeared 20 minutes after
   publishing (the build is stopped after 15). This needs no new GitHub access. The alternative is to read the
   build's own result, which names the cause but needs Rosa's GitHub App to be given one more read-only
   permission, which only you can approve.
2. **Tell me when it is ready?** Recommended: no. The status is quiet and visible; you asked to be able to see it,
   not to be alerted. If you later want a soft one-time sound, it is a small follow-up.
3. **When the office stops looking.** Recommended: it looks closely for the first 10 minutes, then less often until
   30 minutes after publishing, shows "The install file did not appear" with a Check again button from the 20th minute, then stops looking and says when.
