# agent-state Specification

## Purpose

Defines the work states an agent can be in and the rules that turn its events, plus the passing of time,
into one current state per agent that the office can display.

## Requirements

### Requirement: Work states
Each agent SHALL be in exactly one work state at a time: idle, thinking, calling_tool, blocked, handoff, done
or clocked_out. The state SHALL carry the project and, for calling_tool, the tool name.

#### Scenario: New agent starts idle
- **WHEN** an agent from the roster has no events yet
- **THEN** its state is idle, or clocked_out if it is a scheduled agent

### Requirement: Event-driven transitions
Each accepted event SHALL move its session to a state: session_started to idle, prompt_received to thinking,
tool_started to calling_tool, tool_finished to thinking, needs_attention or approval_requested to blocked,
subagent_started to handoff, subagent_finished to thinking, session_finished to done.

#### Scenario: Tool call shows the tool
- **WHEN** a session in thinking receives tool_started with the tool name "Bash"
- **THEN** the session state becomes calling_tool with the tool name "Bash"

#### Scenario: Waiting for permission
- **WHEN** a session receives approval_requested
- **THEN** the session state becomes blocked

#### Scenario: Work resumes after approval
- **WHEN** a blocked session receives tool_started
- **THEN** the session state becomes calling_tool

### Requirement: Scheduled shifts
A scheduled_run_started event SHALL move the scheduled agent to thinking, and scheduled_run_finished SHALL
move it to clocked_out.

#### Scenario: Shift ends
- **WHEN** the Inbox Manager's promo sweep sends scheduled_run_finished
- **THEN** the Inbox Manager's state becomes clocked_out

### Requirement: Quiet periods
A session in thinking or handoff with no new events for 5 minutes SHALL become idle. A session in
calling_tool with no new events for 30 minutes SHALL become idle. A session in done SHALL become idle after
60 seconds. Blocked SHALL never change because of time alone.

#### Scenario: Quiet thinking session goes idle
- **WHEN** a session has been in thinking for 5 minutes with no new events
- **THEN** its state becomes idle

#### Scenario: Long test run stays visible
- **WHEN** a session has been in calling_tool for 20 minutes with no new events
- **THEN** its state is still calling_tool

#### Scenario: Blocked waits for the owner
- **WHEN** a session has been blocked for 2 hours with no new events
- **THEN** its state is still blocked

### Requirement: One displayed state per agent
When an agent has several active sessions, its displayed state SHALL be the highest-priority session state,
in this order: blocked, calling_tool, thinking, handoff, done, idle, clocked_out. The displayed project SHALL be
that session's project.

#### Scenario: Blocked in one project wins
- **WHEN** the Builder is calling_tool in mobile-app and blocked in parks-and-recs
- **THEN** the Builder's displayed state is blocked with the project parks-and-recs

### Requirement: Duplicate and late events
An event whose id was already applied SHALL be ignored. An event older than the latest event already applied
to the same session SHALL NOT change that session's state.

#### Scenario: Duplicate is ignored
- **WHEN** the same event id arrives twice
- **THEN** the second copy changes nothing

#### Scenario: Late event does not rewind
- **WHEN** a session is done and a tool_started event with an earlier time arrives
- **THEN** the session stays done

### Requirement: Deterministic results
Given the same events and the same current time, the derived states SHALL always be the same.

#### Scenario: Replay gives the same answer
- **WHEN** a recorded list of events is replayed twice with the same clock
- **THEN** both runs produce identical states for every agent
