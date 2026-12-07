## ADDED Requirements

### Requirement: Each Codex session gets its own teammate
Each running Codex session, in the terminal or in the Windows desktop app, SHALL show on its own teammate. The
first Codex session SHALL show on Remy, and each further Codex session running at the same time SHALL get an
extra teammate. A session SHALL keep its teammate until it ends or has sent nothing for 30 minutes. Every office
SHALL make the same choice from the same notes.

#### Scenario: Three Codex sessions, three teammates
- **WHEN** the owner runs three Codex sessions at the same time
- **THEN** the office shows Remy and two extra teammates working, each with the Codex chip and one session each

#### Scenario: The terminal and the Windows app at once
- **WHEN** one Codex session runs in the terminal and another in the Windows desktop app
- **THEN** they show on two different teammates, and each card says where its session runs

### Requirement: Extra Codex teammates come and go
An extra Codex teammate SHALL follow the same rule as extra teammates for Claude threads: a name from a fixed
list of spare names, a look made from the session's id, the next free seat in the new-hires area, and the Codex
chip. It SHALL leave the office when its session ends or has sent nothing for 30 minutes. Extra teammates SHALL
never be added to the roster and SHALL have no fun wallet: their office life costs 0 tokens.

#### Scenario: An extra teammate leaves
- **WHEN** an extra Codex teammate's session ends, or sends nothing for 30 minutes
- **THEN** that teammate leaves the office, and the seat is free again

#### Scenario: Remy keeps his session
- **WHEN** Remy's session is still running and another Codex session ends
- **THEN** Remy keeps showing his own session

#### Scenario: The same choice on every computer
- **WHEN** the owner opens the office on two computers that receive the same notes
- **THEN** each Codex session shows on the same teammate, with the same name and look, on both

#### Scenario: A Codex model is never judged by the Claude rule
- **WHEN** an extra Codex teammate reports a GPT model
- **THEN** the office shows it as a fact, as for Remy, and raises no model alert
