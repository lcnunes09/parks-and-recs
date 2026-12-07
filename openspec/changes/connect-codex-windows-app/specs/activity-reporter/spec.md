## ADDED Requirements

### Requirement: Codex in the Windows app connects too
On a Windows computer where the office runs in Ubuntu (WSL), the Codex connect command SHALL also offer to
connect the Codex that runs in the Windows desktop app, by adding hooks to the Windows user's Codex hooks file
that hand each moment to the office's reporter in Ubuntu. It SHALL show what it adds, keep a backup, and change
nothing until the owner says yes; the disconnect command SHALL restore that file exactly as it was. The office
SHALL stay reachable only on the computer itself.

#### Scenario: Connecting finds the Windows app
- **WHEN** the owner runs the Codex connect command in Ubuntu on a Windows computer
- **THEN** it shows the hooks it will add to the Windows app's Codex hooks file as well as the Ubuntu one, and asks before changing either

#### Scenario: Not on Windows
- **WHEN** the owner runs the Codex connect command on a Mac or plain Linux
- **THEN** it connects only that computer's Codex, as before, and says nothing about a Windows app

#### Scenario: Disconnecting restores the Windows file
- **WHEN** the owner runs the Codex disconnect command
- **THEN** both the Windows app's and Ubuntu's Codex hooks files are back to exactly what they were

#### Scenario: Work in the Windows app shows on the Codex teammate
- **WHEN** the owner asks Codex in the Windows desktop app to do something, with the hooks trusted
- **THEN** the Codex teammate shows the work, and the card says the session runs in the desktop app

#### Scenario: The office is closed
- **WHEN** the office or Ubuntu is not running and the Windows app's Codex uses a tool
- **THEN** Codex carries on normally, with no error shown

#### Scenario: Plain ChatGPT chats are not shown
- **WHEN** the owner chats with ChatGPT without using Codex
- **THEN** the office shows nothing for it, because ChatGPT sends no signal about chats
