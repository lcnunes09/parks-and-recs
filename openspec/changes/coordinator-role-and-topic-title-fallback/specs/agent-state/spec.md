## ADDED Requirements

### Requirement: Coordinator and delegating sessions are valid roles across all tools
The office SHALL treat a session as having a valid coordinator role — without marking its role as missing —
when it names itself as a generalist or coordinator, or when it delegates work to a subagent. This rule
SHALL apply identically regardless of whether the session runs in Claude, Codex, or Antigravity.

#### Scenario: Thread labelled as Coordinator
- **WHEN** a session in any tool starts with a Coordinator role label or title tag
- **THEN** the office seats it as a Generalist and does not mark its role as missing

#### Scenario: Unlabelled session delegates to a subagent
- **WHEN** a session in Claude, Codex, or Antigravity has no explicit role label and starts a subagent
- **THEN** the office treats it as a coordinator session and does not mark its role as missing

#### Scenario: Delegation stays remembered for the session
- **WHEN** a session that delegated to a subagent finishes waiting for that subagent
- **THEN** the session continues not to be marked as missing a role for the rest of that session

#### Scenario: Ordinary unlabelled session that never delegates
- **WHEN** a session has no role label, is not a project chat, and has never delegated to a subagent
- **THEN** the office still marks its role as missing as before
