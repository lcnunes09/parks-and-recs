## ADDED Requirements

### Requirement: One command sets up a computer
The setup command SHALL bring a computer from nothing to a running, connected office: the project in its usual
folder, Node 22 and npm 12, the project's libraries, the installed office, the background service, the
`parks-update` and `parks-open` commands in your shell, and Claude Code connected. It SHALL work in Ubuntu on
Windows (bash or zsh) and on a Mac.

#### Scenario: A new Mac
- **WHEN** you run the setup command on a Mac that has never had the office
- **THEN** it ends with the office running as a login item, and `parks-update` and `parks-open` work in a new
  terminal

#### Scenario: A new Windows PC with zsh in Ubuntu
- **WHEN** you run the setup command in Ubuntu on Windows and your shell is zsh
- **THEN** `parks-update` and `parks-open` are added to your zsh settings, not your bash settings, and the office
  runs as a background service

#### Scenario: Node is too old
- **WHEN** the computer has a Node older than 22
- **THEN** the setup command says so, installs Node 22 (asking first when it needs your password), and goes on

### Requirement: Setup does only what is missing
Each step SHALL check whether it is already done, and SHALL change nothing when it is. Running the setup command
again SHALL never add a second copy of a line, replace a key you already have, or reinstall what is installed.

#### Scenario: Run twice
- **WHEN** you run the setup command on a computer where it already finished
- **THEN** every step reports "already set", nothing is asked, and no file changes

#### Scenario: Half set up
- **WHEN** the project and office are installed but office.env has no relay settings
- **THEN** only the relay settings are asked for, and the other steps report "already set"

#### Scenario: Project already there
- **WHEN** the project is already in its folder
- **THEN** it is brought up to date instead of fetched again

### Requirement: Secrets are pasted at a hidden prompt
The setup command SHALL ask for a key only when that key is missing from this computer's office settings. A key
SHALL be typed at a hidden prompt, and SHALL NOT appear on screen, in the command's output, in your shell
history or in any log. After setup, the settings file SHALL be readable only by you.

#### Scenario: Pasting the read key
- **WHEN** you paste the read key at its prompt
- **THEN** nothing shows as you paste, and the output afterwards only says "Read key: saved"

#### Scenario: Key already there
- **WHEN** office.env already has a read key
- **THEN** you are not asked for it, its value is not changed, and it says "Read key: saved, nothing to do"

#### Scenario: Each key is explained before it is asked for
- **WHEN** the setup command asks for the relay address, the read key, the computer key or the fun-budget key
- **THEN** it first says in plain words what that setting is and what it's for, where to find it, and what
  happens if you skip it
- **AND** for the fun-budget key it says that it is an API key from the "Parks & Recs fun" workspace, not your
  Claude Max sign-in, and that only one computer needs it

#### Scenario: Settings file was readable by others
- **WHEN** office.env can be read by other users on the computer
- **THEN** after setup only you can read it

#### Scenario: Ctrl+V that didn't paste
- **WHEN** you press Ctrl+V at a key prompt in a terminal where it doesn't paste, then press Enter
- **THEN** it says nothing was pasted and how to paste in that terminal (Ctrl+Shift+V or a right-click), and asks
  again instead of skipping the key
- **AND** pressing Enter once more skips it

#### Scenario: Paste split by the terminal
- **WHEN** the terminal delivers a pasted key in several pieces
- **THEN** only the key itself is saved, never the terminal's paste markers

#### Scenario: A key that is too short
- **WHEN** you paste only part of a key
- **THEN** it says the key looks incomplete and asks again, without showing what you pasted

### Requirement: Optional keys can be skipped
The read key, the computer key and the fun-budget key SHALL be optional: pressing Enter at their prompt SHALL
skip them. A skipped key SHALL NOT be asked for again on that computer unless you ask the setup command to.

#### Scenario: Skip the fun-budget key
- **WHEN** you press Enter at the fun-budget key prompt
- **THEN** it says right away that the fun-budget key is not saved, the closing report lists it under "Skipped,
  still missing" with the command that adds it later, and the next run doesn't ask for it

#### Scenario: Ask again for skipped keys
- **WHEN** you run the setup command asking it to ask again for skipped keys
- **THEN** it asks for the fun-budget key once more

#### Scenario: No relay on this computer
- **WHEN** you press Enter at the relay address prompt
- **THEN** it skips the relay address and the relay keys, and the office works on its own

### Requirement: The computer gets a name
When the office settings name no computer, the setup command SHALL suggest the computer's own name and let you
type another. It SHALL accept only names the office accepts.

#### Scenario: Keep the suggested name
- **WHEN** the computer is called "home-pc.local" and you press Enter at "Computer name [home-pc]"
- **THEN** the office calls this computer "home-pc"

#### Scenario: A name the office can't use
- **WHEN** you type "My PC!"
- **THEN** it says names may have letters, numbers, spaces and dashes, up to 24, and asks again

### Requirement: Setup ends with a short report
The setup command SHALL end with the office's plain address (never the key) and one line per step: done, already
set, skipped, or needs you (with what to do). When a step fails, it SHALL stop, say which step and why, and
leave earlier steps in place, so running it again carries on from there.

#### Scenario: Everything worked
- **WHEN** setup finishes
- **THEN** the last lines show "Your office: http://localhost:4317/" and how to open it in a new browser

#### Scenario: Something only you can do
- **WHEN** Ubuntu on Windows has no login task to keep it awake
- **THEN** the report lists it under "Needs you" with a link to the guide's step

#### Scenario: A step fails
- **WHEN** installing the office fails because GitHub can't be reached
- **THEN** setup stops at that step, says so, and the steps before it stay done

### Requirement: The first computer to share can make the computer key
When this computer has a relay address and no computer key, the computer key prompt SHALL offer to make a new
one. Making one SHALL ask you to confirm first, because a new key replaces the relay's computer key. The new key
SHALL go to the relay as its `COMPUTER_KEY` without appearing in any command line or log, SHALL be shown on screen
exactly once so you can save it in your password manager, and SHALL be saved to this computer's settings only
after the relay has accepted it.

#### Scenario: Make the computer key on the first computer
- **WHEN** you type "new" at the computer key prompt and confirm
- **THEN** the relay gets a new computer key, it is shown once with where to save it ("Parks & Recs relay computer
  key" in your password manager) and how to use it on your other computers, and this computer's settings keep it

#### Scenario: Change your mind
- **WHEN** you type "new" at the computer key prompt and don't confirm
- **THEN** nothing changes on the relay, and it asks for the computer key again

#### Scenario: The relay doesn't take the key
- **WHEN** the relay can't be reached or refuses the new key
- **THEN** nothing is saved on this computer, and the report says the computer key still needs you, with where to
  read how to make it by hand
