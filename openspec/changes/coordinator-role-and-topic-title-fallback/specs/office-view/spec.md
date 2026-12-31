## ADDED Requirements

### Requirement: Opted-in sanitized topic serves as a title fallback
When a thread has no explicit title, the Threads panel SHALL display the thread's sanitized short topic if
one is available because the owner opted into topic sharing. It SHALL NOT show raw prompt text, and SHALL
NOT fall back to a branch name or session identifier.

#### Scenario: No explicit title, topic sharing enabled
- **WHEN** a thread reports no explicit title and the owner opted into topic sharing so a sanitized topic is present
- **THEN** the Threads panel shows that sanitized topic as the thread's title instead of "Needs fixing: no title"

#### Scenario: No explicit title, topic sharing disabled
- **WHEN** a thread reports no explicit title and topic sharing is turned off (the default)
- **THEN** the Threads panel keeps showing "Needs fixing: no title" (or the known role stand-in) without reading or displaying prompt text

#### Scenario: Explicit title always wins over topic
- **WHEN** a thread has both an explicit title and a sanitized topic
- **THEN** the Threads panel shows the explicit title

### Requirement: Coordinator threads show cleanly without unnecessary fixing lines
A thread that qualifies as a coordinator across any tool SHALL NOT display **no role** in a Needs fixing
line. Combined with an opted-in sanitized topic, a top-level coordinator chat shows cleanly with no
unnecessary warning.

#### Scenario: Delegating coordinator with opted-in topic
- **WHEN** a top-level coordinator session in Claude, Codex, or Antigravity has no explicit title or role line, delegates to a subagent, and has a sanitized topic available
- **THEN** its row shows the sanitized topic and displays no "Needs fixing: no title and no role" warning

#### Scenario: Delegating coordinator without topic sharing
- **WHEN** a top-level coordinator session has no explicit title or role line, delegates to a subagent, and topic sharing is off
- **THEN** its row does not warn about "no role"
