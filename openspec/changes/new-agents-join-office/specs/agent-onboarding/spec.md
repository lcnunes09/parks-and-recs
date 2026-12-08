## ADDED Requirements

### Requirement: Every new agent introduces itself
Whoever creates an agent for the owner SHALL finish by introducing it to the office in one fixed step. The
introduction SHALL say the agent's name, its job, where it runs (on a schedule, in the cloud, or on the owner's
computer), the model it was set up with, the project or area it belongs to, what it says it may do alone and what
it says needs the owner's OK, and, for a scheduled agent, the name of each of its tasks. The same step SHALL work for
any agent, whatever its job.

#### Scenario: A scheduled agent is created
- **WHEN** a chat creates a scheduled agent and finishes by introducing it
- **THEN** the office receives its name, job, "runs on a schedule", model, project and task names

#### Scenario: Any job
- **WHEN** a chat creates an agent for a job the office has never seen
- **THEN** the same introduction step is used and no change to the office is needed first

### Requirement: Nothing joins without the owner's approval
An introduction SHALL create a request in the Needs you list (shown as an orange row in the "New teammates" group at the
top of the Threads panel) and SHALL NOT put a character in the office. The Hire card SHALL
show the name, job, where it runs, the model and what it says it may do, each labelled as the creator's words. The
owner SHALL be able to rename the agent, and SHALL choose **Hire** or **Decline**. A declined request SHALL leave
nothing behind in the office.

#### Scenario: A request waits
- **WHEN** an introduction arrives
- **THEN** Needs you shows "A new teammate wants to join" with the details, and no new character is in the office

#### Scenario: Hire
- **WHEN** the owner presses Hire
- **THEN** the agent has a desk and a name card in the office within seconds, on every computer the owner uses

#### Scenario: Decline
- **WHEN** the owner declines
- **THEN** the request disappears and no desk is made

#### Scenario: No answer
- **WHEN** the owner never answers a request
- **THEN** it stays in Needs you and the agent is never drawn

### Requirement: A request is hired only from its card
The request's row in the Threads panel SHALL have one button, "Review and hire", that opens the Hire card. Hire and
Decline SHALL be on the card only, so the model and what the creator says it may do are always seen first.

#### Scenario: No quick hire
- **WHEN** a request is shown in the Threads panel
- **THEN** its row offers only "Review and hire", and Hire and Decline are on the card

### Requirement: The model is part of the approval
The request SHALL show the model the agent was set up with. Sonnet 5.5 and the cheaper Haiku SHALL need no extra
question. Opus or Fable SHALL make the Hire button say that it needs the owner's OK for that model, and hiring SHALL
record that approval. The office SHALL NOT change the agent's real model; it SHALL alert when a later note shows a
model the owner did not approve.

#### Scenario: Default model
- **WHEN** the introduction names Sonnet 5.5
- **THEN** the request shows it with no warning

#### Scenario: A bigger model
- **WHEN** the introduction names Opus 5.5
- **THEN** the Hire button reads that it needs the owner's OK for Opus 5.5, and the office records the approval only if she hires

#### Scenario: A different model later
- **WHEN** a hired agent's note shows a model other than the approved one
- **THEN** the office raises the same alert it raises for any other teammate

### Requirement: A personal look and name, changeable
A hired agent SHALL get a name (the creator's suggestion or the next free one), a look and desk items chosen by the
office, all different from the existing team and extra teammates, and the owner SHALL be able to change the name
and look from its card. A name already used by a teammate SHALL NOT be accepted.

#### Scenario: Name already taken
- **WHEN** an introduction suggests the name of an existing teammate
- **THEN** the request proposes a free name instead and says why

#### Scenario: Changing the look
- **WHEN** the owner changes a hired agent's look
- **THEN** the change shows on every computer and survives restarts

### Requirement: A hire has no fun budget unless switched on
A hired agent SHALL cost no tokens for office life. The owner SHALL be able to give it the usual daily fun
allowance from its card, and SHALL see on the card whether it has one.

#### Scenario: Default
- **WHEN** an agent is hired
- **THEN** it lives office life at no token cost and its card says "No fun budget"

### Requirement: Reporting travels with the agent
The introduction SHALL give the creator the exact way the agent reports, for where it runs. A scheduled or cloud
agent SHALL be able to report without this repository being checked out, using only the cloud setup the owner
already has. The way SHALL send only the allowed facts (which agent, start and end of a run, project, model) and
never what the agent reads or writes.

#### Scenario: A scheduled agent without the repository
- **WHEN** a scheduled agent runs in a cloud environment that does not have this repository
- **THEN** its run still shows as started and finished in the office

#### Scenario: An environment without the setup
- **WHEN** the agent's cloud environment has no way to reach the office
- **THEN** the card says it has never reported and names what is missing, without saying the agent is broken

### Requirement: A hire that has not reported yet
A hired agent that has sent no note SHALL show as new and not yet reported, at its desk, from the moment it is
hired. The office SHALL NOT show it as working, healthy, late or failed. The first real note SHALL replace this.

#### Scenario: Hired, no run yet
- **WHEN** the owner hires a scheduled agent that has not run
- **THEN** it shows at its desk as "New, has not reported yet"

#### Scenario: How it looks
- **WHEN** a hire has not reported
- **THEN** its portrait is a silhouette with a dashed grey outline and a "New" pill, its card says "New, has not reported yet", and it is never drawn green or working

#### Scenario: First run
- **WHEN** its first run starts
- **THEN** it shows working like any teammate and the "new" mark goes away after the run ends

### Requirement: The office never claims what it cannot know
For a scheduled agent the office SHALL show when it was last heard and whether it is quiet. It SHALL NOT show a next
run, a missed run or a failure, because it does not read the scheduler. A schedule the creator described SHALL be
shown only as "as described when hired".

#### Scenario: Silent for days
- **WHEN** a scheduled agent has sent nothing for three days
- **THEN** the card says "Last heard 3 days ago" and "Quiet", and does not say it failed

### Requirement: Letting an agent go
The owner SHALL be able to let a hired agent go from its card, after one confirmation. It SHALL leave the office and
free its desk, its past notes SHALL stay in the history, and the office SHALL ignore its later notes. The
confirmation SHALL say that the real task keeps running until it is paused or deleted where it was created.

#### Scenario: Let go
- **WHEN** the owner lets the usage-checking agent go
- **THEN** it disappears from the office and the Team list on every computer, and its past activity is still in the history

#### Scenario: It keeps reporting
- **WHEN** a let-go agent's task runs again
- **THEN** its notes are ignored and the Control tower lists it once as "let go, still reporting"

#### Scenario: Hire again
- **WHEN** the owner hires the same agent again
- **THEN** it returns with its old name and look

### Requirement: Strangers are held, not drawn
When notes arrive from a name the office does not know and that never introduced itself, the office SHALL keep the
notes aside and ask in Needs you whether to hire it. It SHALL draw nothing until the owner agrees.

#### Scenario: Unknown name reports
- **WHEN** a note comes from a name that is not on the team, in the hired list or let go
- **THEN** Needs you asks "Someone unknown is reporting: hire it?" with Hire and Ignore, and says how many notes are held aside

#### Scenario: Hire a stranger
- **WHEN** the owner presses Hire on a stranger
- **THEN** the Hire card opens with the name from its notes, no creator's words, and the job left for the owner to type

#### Scenario: Ignore a stranger
- **WHEN** the owner presses Ignore
- **THEN** the held notes are dropped after 7 days, the office does not ask again for that name, and the Control tower lists it once as ignored

### Requirement: Limits that keep the office readable
The office SHALL accept at most 12 hired agents and 5 waiting requests at a time. Requests beyond that SHALL be
refused with a plain message to the creator, and SHALL NOT push older requests out.

Strangers held aside do not count toward the five waiting requests.

#### Scenario: Too many waiting
- **WHEN** a sixth introduction arrives while five wait
- **THEN** it is refused and the five stay, and the Control tower says once how many introductions were refused today

#### Scenario: Twelve hired
- **WHEN** twelve agents are hired and a request is waiting
- **THEN** Hire on its card is unavailable and says "12 of 12 hired. Let one go first", the request keeps its place, and it can be hired after a Let go

### Requirement: Hires are not work roles
A hired agent SHALL NOT take work threads by role and SHALL NOT be counted among the extra teammates that the office
hires when a role is busy.

#### Scenario: Role line names a hire
- **WHEN** a thread's role line names a hired agent
- **THEN** the office treats the thread as having no role, as it does for any unknown role
