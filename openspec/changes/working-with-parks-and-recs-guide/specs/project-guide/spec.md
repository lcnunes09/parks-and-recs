# Spec Delta

## ADDED Requirements

### Requirement: One guide any project can follow
The repository SHALL hold one guide that tells any project's agents how to work with Parks & Recs: how the office and its agents work, starting a thread, following pull requests, asking for a release, the project's command line tool, adding an agent, the process from spec to ship, and connecting, updating and privacy. It SHALL name no person and hold no secret.

#### Scenario: A stranger reads the guide
- **WHEN** someone who has never seen the repository opens the guide
- **THEN** every topic above has its own section, and the page names no owner, key or personal folder

### Requirement: A block the owner copies once
The top of the guide SHALL hold a short block, headed "Copy this into your project's instructions", that is the office's shared rules list plus the guide pointer and version line. The owner SHALL only need to approve it.

#### Scenario: The block matches the shared rules
- **WHEN** the shared rules list changes
- **THEN** the guide's block shows the same rules, or the checks fail

### Requirement: Adopting never overwrites a project's own choices
A project that already has instructions SHALL compare them with the guide and report to its owner what the guide adds, what conflicts and what the project has that the guide lacks. It SHALL change nothing until the owner decides, and SHALL record each difference the owner keeps so it is not raised again.

#### Scenario: A project with its own rules
- **WHEN** an agent adopts the guide in a project whose instructions already name a different default process
- **THEN** the owner is told of the conflict and nothing is replaced until the owner answers

#### Scenario: A kept difference
- **WHEN** the owner keeps a difference
- **THEN** it is written in the project's instructions and a later check does not raise it again

### Requirement: The guide has a version and a change list
The guide SHALL carry one version number that rises with each change, and a list saying for each version what changed and what a project should do. A project's instructions SHALL record the version they follow.

#### Scenario: Version and list agree
- **WHEN** the guide's version is read
- **THEN** it equals the newest entry of the change list and the version in the copy-this block

### Requirement: A project hears about a newer guide
When a project's agent starts a thread and can read the guide, it SHALL compare the guide's version with the one its instructions record. If the guide is newer, it SHALL tell the owner what changed and propose the update, and SHALL NOT apply it unasked.

#### Scenario: A newer version
- **WHEN** the guide is at version 3 and the project records version 2
- **THEN** the owner is told what changed in version 3 and sees the proposed update

#### Scenario: The guide cannot be read
- **WHEN** the project cannot open the guide
- **THEN** it says so once and carries on with the rules it has

### Requirement: Handing the guide to a project is easy
The guide SHALL give three ways to hand it to a project: one sentence pointing to it, a ready-made skill file, and the pasted block for projects that cannot read it, such as cloud projects. It SHALL say which suits which.

#### Scenario: A cloud project
- **WHEN** a project cannot read the owner's personal instructions or open web addresses
- **THEN** the guide tells the owner to commit the block into the project once

### Requirement: The guide covers asking for a release
The guide SHALL tell a project that when merged work is worth shipping it must say a release is needed and ask the Release keeper through the reporter's release request. It SHALL say only the owner's own press publishes, and list the per-project setup a release needs.

#### Scenario: A release is needed
- **WHEN** a project finishes work worth shipping
- **THEN** its agent tells the owner and sends the release request, and does not publish anything itself

#### Scenario: Release setup is missing
- **WHEN** the request is refused because the project is not set up
- **THEN** the agent reports the reason and the setup steps the owner has to do

### Requirement: The guide asks every project for a complete command line tool
The guide SHALL ask each project to keep one command line tool for what its owner does by hand. Its help SHALL list every command, grouped, with one example each and a plain warning on any command that deletes or overwrites data. A command SHALL be added to the help in the same change that adds it, and a test SHALL fail when one is missing.

#### Scenario: A new command
- **WHEN** a change adds a command to the tool
- **THEN** the same change adds it to the help with an example, or the test fails

#### Scenario: A destructive command
- **WHEN** a command deletes or overwrites data
- **THEN** its help entry carries a warning line that shows even without colors

### Requirement: The guide explains adding an agent
The guide SHALL explain that an agent a project creates joins the office by being introduced to the owner, who approves it once, and SHALL say what the introduction states, where the agent runs and how it reports.

#### Scenario: A new scheduled agent
- **WHEN** a project creates an agent for a recurring job
- **THEN** it introduces the agent, tells the owner a hire card waits, and the agent does not appear until approved

### Requirement: The guide names the process and its alternatives
The guide SHALL describe the full process (spec, build, review, QA, ship), when to use each shorter one (build, review, ship; spec only; docs only; none for non-code projects), and that a project may name its own default. A quick fix SHALL still get a review.

#### Scenario: Choosing a process
- **WHEN** an agent reads the guide before a small fix
- **THEN** it finds the shorter process, and that the review step stays

### Requirement: The README says what this is and how to use it
The README SHALL say in plain words what Parks & Recs is, who it is for, what it needs, how to set it up and how to connect a project through the guide.

#### Scenario: A first-time reader
- **WHEN** a reader opens the README
- **THEN** they learn what the office is and find the link to the guide within the first screen
