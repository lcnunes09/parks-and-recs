# Proposal: A new project connects to Rosa by itself, with one human step

## Why

Connecting another project to Rosa's release door takes three separate pieces, and today the owner finds out one
piece at a time and does each by hand:

- **The release list.** The project's name must be added to a list in a settings file on the owner's computer, and the
  office restarted.
- **Rosa's GitHub App on the project.** An installation the owner must do on GitHub.
- **The main-line rule.** A rule on the project's main line that needs a pull request and lets nobody, Rosa included,
  skip it. Today the owner makes it by hand in GitHub or with a copied command.

When a release is asked for in a project that is not connected, the asking thread gets only "this project is not
connected". It does not say which piece is missing, so the owner reads a separate note, does the pieces, and asks the
thread to try again. Two of the three pieces are things the office can do itself. Only one cannot be done by anyone
but the owner.

## What changes

- **The one human step, named exactly:** the owner installs Rosa's GitHub App on the project, on GitHub, choosing
  "Only select repositories" and ticking that project. GitHub allows only the account owner to do this, with a
  sign-in confirmation, so no program can do it for her. Everything else happens by itself.
- **A refusal says what is missing.** When a release request is refused because the project is not connected, the
  asking thread reads in plain words that the one thing left is installing Rosa's App, with the project named.
- **One card names that step.** The office opens one card for the project. It shows the three pieces, ticks the ones
  in place, and offers a single button that opens the right GitHub page. No other button is needed.
- **The release list fills itself.** Once the office sees Rosa's App installed on a project that asked for a release,
  it adds the project to the release list on its own, with no file editing and no restart.
- **The main-line rule is made by itself.** Once the App is installed, the office creates the rule through the
  owner's own GitHub sign-in already on her computer, never with Rosa's App (her access to repository settings stays
  read-only). The rule needs a pull request and has an empty list of who may skip it. The owner's installation of the
  App is her consent for this; the card says what was done.
- **The office re-checks and tells the asking thread.** When the pieces are in place, the office sends the request
  again itself and the asking thread is told it was accepted.
- **The owner is told, not asked.** Nothing here needs a press. Releasing itself still needs the owner's press in an
  office window, as before.

## Out of scope

- Giving Rosa's App more power on GitHub.
- Editing or weakening an existing main-line rule. If one exists and is not safe, the card says so and links it.
- Approving or publishing a release.
- Connecting projects to the office itself (rules, guide, agent library); a separate proposal.
- Storing a GitHub sign-in or token anywhere.

## Sign-off points for the owner

1. The App installation is the single human step and counts as her consent to the two automatic ones.
2. The office may add the project to the release list by itself, after the App is seen on it and a thread asked.
3. The office may create the main-line rule by itself with her own sign-in. Side effect: nobody can push straight to
   that project's main line afterwards; changes go through pull requests.
4. Open questions at the end of the design.
