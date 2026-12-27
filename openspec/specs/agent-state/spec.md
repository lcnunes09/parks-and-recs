# agent-state Specification

## Purpose

Describes what each agent is doing right now, as the office shows it: working, waiting for you, handing off,
done, idle or off shift. It also covers how the office decides when an agent has gone quiet, and what it shows
when one agent is busy in several projects at once. The technical rules live in the change's design document.

## Requirements

### Requirement: What an agent can be doing
Each agent SHALL show exactly one of these at a time: idle, thinking, using a tool, waiting for you, handing
off to a helper, replied, done, or off shift. The office SHALL also show which project it is about and, while the agent
uses a tool, which tool.

#### Scenario: A new agent starts idle
- **WHEN** an agent is on the team but has not done anything yet
- **THEN** the office shows it as idle, or off shift if it is a scheduled agent

### Requirement: Activity moves the agent
The office SHALL update an agent as its work happens: a new session makes it idle, a prompt from you makes it
thinking, a tool starting makes it use that tool, a tool finishing makes it thinking again, a request for your
attention or approval makes it wait for you, a helper starting makes it hand off, a helper finishing makes it
thinking, finishing a turn with an answer for you makes it replied, and the session ending makes it done.

#### Scenario: Using a tool shows the tool
- **WHEN** the Builder is thinking and starts using the "Bash" tool
- **THEN** the office shows the Builder using a tool, and that the tool is "Bash"

#### Scenario: Waiting for your permission
- **WHEN** an agent asks for your approval
- **THEN** the office shows it waiting for you

#### Scenario: Work resumes after you approve
- **WHEN** an agent that was waiting for you starts using a tool
- **THEN** the office shows it using the tool again

#### Scenario: A reply is not the end
- **WHEN** an agent finishes its turn with an answer for you
- **THEN** the office shows it replied, not done

### Requirement: Scheduled shifts
When a scheduled agent's shift starts, the office SHALL show it thinking. When the shift ends, the office SHALL
show it off shift.

#### Scenario: The shift ends
- **WHEN** the Inbox Manager finishes its promo sweep
- **THEN** the office shows the Inbox Manager off shift

### Requirement: Going quiet
An agent that has been thinking or handing off with no news for 5 minutes SHALL show as idle. An agent using a
tool with no news for 30 minutes SHALL show as idle. An agent that is done SHALL show as idle after 60 seconds.
An agent waiting for you SHALL keep waiting, however long it takes.

#### Scenario: A quiet thinker goes idle
- **WHEN** an agent has been thinking for 5 minutes with no news
- **THEN** the office shows it as idle

#### Scenario: A long test run stays visible
- **WHEN** an agent has been using a tool for 20 minutes with no news
- **THEN** the office still shows it using the tool

#### Scenario: Waiting for you never times out
- **WHEN** an agent has been waiting for you for 2 hours
- **THEN** the office still shows it waiting for you

### Requirement: One status per agent, most urgent first
When an agent is active in several projects, the office SHALL show the most urgent status, in this order:
waiting for you, using a tool, thinking, handing off, done, idle, off shift. The project shown SHALL be the one
behind that status.

#### Scenario: Waiting for you wins
- **WHEN** the Builder is using a tool in Mobile App and waiting for you in Parks & Recs
- **THEN** the office shows the Builder waiting for you, in Parks & Recs

### Requirement: Repeated and late news
News the office has already seen SHALL be ignored. News that arrives late, after something newer about the same
session, SHALL NOT turn the clock back.

#### Scenario: The same news twice
- **WHEN** the same activity note arrives twice
- **THEN** the second copy changes nothing

#### Scenario: Late news does not turn the clock back
- **WHEN** a session is done and an older note about starting a tool arrives
- **THEN** the session stays done

### Requirement: Same history, same picture
Given the same history of activity and the same time of day, the office SHALL always show the same thing.

#### Scenario: Replaying gives the same picture
- **WHEN** a recorded day of activity is replayed twice at the same time
- **THEN** both replays show every agent in the same state

### Requirement: A role tag is read the same in every spelling
The office and the reporter SHALL read a role tag (at the start of a thread's title, or on a `Role:` line) with
capitals, extra spaces and hyphens ignored, so "Quick fix", "Quick-fix", "Quickfix" and "QUICK FIX" each name the one
quick fix role. Both SHALL read tags through one shared list of the eight roles; a word outside the list SHALL still
give no role, and nothing SHALL be guessed from other words of the title.

#### Scenario: A quick fix in another spelling
- **WHEN** a thread's title is "Quick-fix: Misaligned footer link"
- **THEN** the thread is seated on the Builder on the quick fix chain, and its row shows "Misaligned footer link"

#### Scenario: The same title through the reporter
- **WHEN** a thread's first message states the title "Quickfix: Broken cover image" and holds no labelled lines
- **THEN** the reporter sends the quick fix role, and nothing else of the title

#### Scenario: A near miss
- **WHEN** a title starts "Quick fixes:" or "Quick:"
- **THEN** it names no role and the thread shows as having no role chosen

### Requirement: Every thread names the teammate role that does it
Every thread SHALL state the role of the teammate who does its work when it starts, whoever starts it: the
coordinator, another thread, a helper or any other tool. The role SHALL be one of a fixed list: Spec writer, UX
designer, Builder, Quick fix, Reviewer, QA tester, Release keeper and Generalist. A thread SHALL keep that role
for its whole life, and the office SHALL use only that role to choose the teammate.

#### Scenario: A thread states its role
- **WHEN** a thread starts with the role Reviewer
- **THEN** the office seats it on the reviewer, and on nobody else

#### Scenario: Any starter
- **WHEN** a thread is started by another thread or by a helper, and states the role Builder
- **THEN** the office treats it exactly like a thread the coordinator started with that role

#### Scenario: Any project
- **WHEN** two threads in two unrelated projects state the roles Builder and Spec writer, with no repository and no branch
- **THEN** the office seats them on the builder and the spec writer, and the project names make no difference

### Requirement: A thread's first message carries two labelled lines
Because a cloud thread's title may not reach the office and its branch carries no feature, every thread's first
message SHALL start with two fixed lines: `Role: <one of the eight roles>` and `Feature: <topic>` (or `Feature:
none`). The title tag stays as a second source, and the first role found is kept for the thread's life.

#### Scenario: A cloud thread names its role and feature
- **WHEN** a cloud thread's first message starts with `Role: Reviewer` and `Feature: seat-threads`
- **THEN** the office seats it on the reviewer and joins it to the seat-threads feature, whatever its title or branch

### Requirement: The reporter reads only those two lines
The reporter SHALL match only the two labelled lines, the role against the closed role list and the feature against
a topic-name pattern, and SHALL send only the matched values. The rest of the message SHALL never leave the
computer. This changes "the office never reads what a thread says" to "the office reads only two labelled lines",
and was approved by the owner on 8 December 2026.

#### Scenario: Only the two lines are sent
- **WHEN** a first message holds the two lines and a long request after them
- **THEN** only the role and the feature name are sent, never the request

#### Scenario: A line that does not match
- **WHEN** the `Role:` line holds a word that is not one of the eight roles
- **THEN** it is ignored, and the title tag is tried

### Requirement: Starters follow a written rule
The project docs and the instructions of every agent that can start a thread SHALL say that a thread starts with
its role, and what to write when a phase ends.

#### Scenario: The rule is where starters read it
- **WHEN** an agent that can start threads is given its instructions
- **THEN** they say to start every thread with its role

### Requirement: A request that is not specific goes to the Generalist
When a request is not specific enough to name one role, the starter SHALL give it the Generalist role. The
Generalist SHALL work out what the work is and which chain it needs, and SHALL hand it on with a note naming the
role that goes next, the feature and what has been found. The Generalist SHALL NOT do the later phases itself.
This replaces the earlier rule of giving unknown work to the first free teammate.

#### Scenario: A vague request
- **WHEN** the owner asks for something that does not say what kind of work it is
- **THEN** a Generalist thread starts, works out the job, and hands on to the matching specialist with a note

#### Scenario: The Generalist does not build
- **WHEN** the Generalist finds that the work is a quick fix
- **THEN** it hands on to a Quick fix thread and does not make the change itself

#### Scenario: The Generalist is busy
- **WHEN** a second vague request arrives while Sam has a thread
- **THEN** an extra generalist is hired for it

### Requirement: A thread only goes to a teammate whose role fits
The office SHALL seat a thread on a teammate whose role is the one the thread named, and SHALL NOT place it on
anyone else only because they are free. Quick fix is the Builder's role, so it takes a builder.

#### Scenario: A quick fix takes a builder
- **WHEN** a thread states the role Quick fix
- **THEN** the office seats it on a builder, and its card shows it is a quick fix

#### Scenario: The right teammate is busy
- **WHEN** a thread states the role Reviewer and the reviewer already has a thread
- **THEN** the office does not give it to the spec writer, the builder or anyone else

### Requirement: One thread keeps one specialist
The office SHALL keep a thread on the same teammate until it ends. It SHALL NOT hand a thread from one teammate to
another. Another phase of the same feature is another thread.

#### Scenario: The branch changes
- **WHEN** a Builder thread starts working on a spec branch
- **THEN** the thread stays with the builder, and nothing is shown as handed over

### Requirement: A thread with no role waits for one
When a thread arrives with no role, or with a word that is not on the list, the office SHALL NOT guess one from
its branch, its title or its project. It SHALL keep the thread on a holding place on the generalist, shown as a row
in the Threads panel marked "no role yet" and still working, with a way to choose its role from the row, one
choice for each role.

#### Scenario: No role stated
- **WHEN** a thread starts with a title that names no role
- **THEN** the office shows it as a "no role yet" row, held on Sam, with a way to choose a role

#### Scenario: A word that is not a role
- **WHEN** a thread's title starts with a word that is not on the list
- **THEN** the office treats it as having no role, and does not pick a teammate

#### Scenario: The owner chooses a role
- **WHEN** the owner chooses Reviewer for a "no role yet" row
- **THEN** the thread is seated on the reviewer and the row no longer says "no role yet"

#### Scenario: Waiting is honest
- **WHEN** a thread has no role yet
- **THEN** the office shows that it is working and waiting for a role, never that it is paused

### Requirement: When nobody with the role is free, the office hires an extra with that role
When every teammate with the role a thread needs already has a thread, the office SHALL hire an extra teammate
with the same role for that thread, instead of using someone whose role does not fit. This replaces the earlier
rule of giving such a thread the next free teammate in a fixed order. The regular teammates and the hires are one
pool for each role, shared by every project.

#### Scenario: The fitting teammate is busy
- **WHEN** a second Builder thread starts while Leo already has a thread
- **THEN** an extra builder is hired for the second thread, and nobody else takes it

#### Scenario: Two projects at once
- **WHEN** a Builder thread in one project starts while Leo has a thread from another project
- **THEN** an extra builder is hired for it, and the project makes no difference to who is chosen

#### Scenario: The same choice on every computer
- **WHEN** the owner opens the office on two computers that receive the same notes
- **THEN** each thread shows on the same teammate on both

### Requirement: A hired extra shows its role
A hired extra SHALL show the role they were hired for ("Builder, extra"), sit at a new-hires desk, use no tokens,
and leave when their thread ends.

#### Scenario: An extra builder
- **WHEN** an extra is hired for a Builder thread
- **THEN** their card says Builder and extra, and they leave when the thread ends

### Requirement: Hires are limited, across all projects
The office SHALL hire at most four extra teammates at a time in total, across every role and every project, or the
number the owner sets in the team list (zero means never hire).

#### Scenario: The limit is reached
- **WHEN** four extras are working and a new thread needs a builder while Leo has a thread
- **THEN** the office does not hire a fifth extra, and the thread is shown as waiting for a Builder

#### Scenario: The limit is shared
- **WHEN** two projects have two extras each and a third thread in either project needs one
- **THEN** it waits, whichever project it belongs to

### Requirement: Work beyond the limit waits in view, first come first served
When the limit is reached, a thread that needs a role nobody has free SHALL wait in a queue the owner can see,
shown as "Waiting N min for a Builder" with its project, and the thread first in line marked "first in line". It SHALL take the first teammate with that role who frees up,
or the first hire slot that opens, in the order the threads arrived, whichever project they belong to. A waiting
thread SHALL still show as working, because the office only follows work and cannot hold it back.

#### Scenario: A teammate frees up
- **WHEN** Leo's thread ends while two threads wait for a builder
- **THEN** the one that arrived first takes Leo and the other keeps waiting

#### Scenario: A hire slot opens
- **WHEN** an extra's thread ends while a thread waits for a builder
- **THEN** the waiting thread is given a hire with the builder role

#### Scenario: Two projects compete
- **WHEN** a thread from one project and a thread from another both wait for a builder, and the first one arrived earlier
- **THEN** the earlier one is seated first, and the queue names each thread's project

#### Scenario: First in line
- **WHEN** two threads wait for a builder
- **THEN** the one that arrived first reads "first in line" and shows how many minutes it has waited

#### Scenario: Never hire
- **WHEN** the owner sets the limit to zero and a Builder thread starts while Leo has a thread
- **THEN** the second thread is shown as waiting for a Builder

#### Scenario: The wait is honest
- **WHEN** a thread is waiting for a teammate
- **THEN** the office shows that it is working and waiting for a teammate to free up, never that it is paused

### Requirement: Each role has a model, and some run on the cheapest
The team list SHALL set the model each role runs on, with Sonnet 5.5 as the default. The Release keeper and Quick
fix threads SHALL run on the cheapest model. A stronger model for any role SHALL still need the owner's approval.
The office SHALL show the model a thread is actually using, as it does today. It SHALL NOT start or switch a model itself: the team list records the intended model, and the starter or the owner applies it.

#### Scenario: The release keeper
- **WHEN** the owner looks at the team list
- **THEN** the Release keeper is set to the cheapest model and every other role to Sonnet 5.5

#### Scenario: A quick fix
- **WHEN** a Quick fix thread is started
- **THEN** it is meant to run on the cheapest model, and the team list says so

#### Scenario: A stronger model
- **WHEN** a role is set to a model stronger than Sonnet 5.5 without the owner's approval
- **THEN** the office shows it needs approval, as it does today

### Requirement: Seating works for any project
The office SHALL seat threads the same way for every project, on every computer and cloud environment, with one
team list serving all of them. It SHALL NOT depend on a project's name, a repository, a folder path or a branch.

#### Scenario: Work with no repository
- **WHEN** a thread in a project with no repository states the role Generalist
- **THEN** the office shows it on Sam

#### Scenario: A project the office has never heard of
- **WHEN** a cloud thread in a new project states the role Spec writer
- **THEN** the office shows it on Iris

### Requirement: Asking you a question means waiting for you
When an agent asks the owner a question during a turn, using one of the dedicated asking steps (a decision
card, or Claude's question tool), and then ends that turn, the office SHALL show it waiting for you, with the
line "Asked you a question", instead of replied. It SHALL keep waiting until a new prompt reaches that session,
the agent starts working again, or the session ends. A turn that ends without such a step SHALL still show as
replied.

#### Scenario: A decision card puts the thread in Needs you
- **WHEN** a cloud thread posts a decision card, sends a short message and ends its turn
- **THEN** the office shows its agent waiting for you, with the line "Asked you a question"

#### Scenario: Claude's question tool counts too
- **WHEN** a session on the owner's computer uses Claude's question tool and its turn ends
- **THEN** the office shows its agent waiting for you

#### Scenario: Answering clears it
- **WHEN** the owner answers and the thread receives her answer as a new prompt
- **THEN** the office shows the agent thinking, no longer waiting for you

#### Scenario: An ordinary reply is still a reply
- **WHEN** a thread ends its turn without using an asking step, even if its message ends with a question
- **THEN** the office shows its agent replied, not waiting for you

#### Scenario: The question is remembered only for that turn
- **WHEN** a thread asked a question in one turn, got an answer, and ends its next turn without asking
- **THEN** the office shows its agent replied

#### Scenario: Waiting on a question never times out
- **WHEN** an agent has been waiting on a question for 10 hours
- **THEN** the office still shows it waiting for you

### Requirement: A thread in line keeps its own state
A thread in line SHALL keep the state its own notes give it (working, replied, asking, quiet). Being in line SHALL
NOT change that state, hold the thread back or mark it paused; it only means no desk is shown for it yet. Only a
thread with no work done yet SHALL be counted as waiting.

#### Scenario: A working thread in line
- **WHEN** a thread's latest note says it is working and no desk is free
- **THEN** it counts as working, not as waiting

#### Scenario: Seating order unchanged
- **WHEN** a desk frees up and two threads are in line
- **THEN** the one that arrived first is seated, exactly as before, whatever words each row shows

### Requirement: Each running thread gets its own teammate
When a main session or cloud thread starts working, the office SHALL give it a teammate from the build team
(Sam, Iris, Amara, Leo, Priya, Kenji, Rosa) who has no running thread. The thread SHALL keep that teammate
until the session ends or has sent nothing for 30 minutes. Every office SHALL make the same choice from the same
notes. Scheduled shifts and Codex sessions SHALL never take a build-team teammate.

#### Scenario: Four threads, four teammates
- **WHEN** four threads are working at the same time and none of them names its kind of work
- **THEN** the office shows four different teammates working, one thread each

#### Scenario: A thread keeps its teammate
- **WHEN** Leo was given a thread an hour ago and that thread starts a new turn
- **THEN** the office still shows the thread on Leo

#### Scenario: A finished thread frees the teammate
- **WHEN** Leo's thread ends, or sends nothing for 30 minutes
- **THEN** Leo is free for the next new thread

#### Scenario: The same choice on every computer
- **WHEN** the owner opens the office on two computers that receive the same notes
- **THEN** each thread shows on the same teammate on both

### Requirement: The teammate fits the work when the office can tell
When a new thread's kind of work is known, the office SHALL give it the teammate for that kind if that teammate
is free: specs and docs to Iris, features, fixes and refactors to Leo, tests to Kenji, releases, tooling and
build changes to Rosa. When the kind is not known, or that teammate is busy, the office SHALL give it the next
free teammate in a fixed order that the owner can change in the team list. The first unknown thread SHALL go to
Sam, so a single thread looks as it does today.

#### Scenario: A spec thread goes to Iris
- **WHEN** a new thread works on a spec branch and Iris is free
- **THEN** the office shows the thread on Iris

#### Scenario: The right teammate is busy
- **WHEN** a new fix thread starts while Leo already has a thread
- **THEN** the office shows it on the next free teammate in the fixed order

#### Scenario: Unknown work starts with Sam
- **WHEN** the only running thread does not name its kind of work
- **THEN** the office shows it on Sam

### Requirement: Extra teammates
When no regular teammate is free for a new session or thread, the office SHALL add an extra teammate for that
one session, instead of doubling up, so the number of characters working always equals the number of sessions
working. An extra teammate SHALL leave the office when its session ends or sends nothing for 30 minutes. For
Claude threads the regular team is the build team; other tools follow this rule with their own regular team.

#### Scenario: An eighth thread
- **WHEN** seven threads are running on the seven build-team teammates and an eighth starts
- **THEN** an extra teammate, Nova, appears at a new-hires desk and shows the eighth thread

#### Scenario: The extra leaves
- **WHEN** Nova's thread ends
- **THEN** Nova leaves the office and her desk is free again

#### Scenario: No extras while someone is free
- **WHEN** a build-team teammate is free and a new thread starts
- **THEN** the thread goes to that teammate and no extra teammate appears

### Requirement: What an extra teammate is like
An extra teammate SHALL get a name from a fixed list of spare names (Nova, Juno, Milo, Ada, Theo, Lux, Kai, Bea,
then numbered), a look made from the session's id, and the next free desk in the new-hires area. It SHALL carry
the same chips as its session (In the cloud, Codex). It SHALL never be added to the team list file and SHALL
have no fun wallet: its office life runs on code only, at 0 tokens.

#### Scenario: The same extra on every computer
- **WHEN** the owner opens the office on two computers while Nova is working
- **THEN** Nova has the same name and look on both

#### Scenario: Extras cost no tokens
- **WHEN** an extra teammate takes a break or chats in the office
- **THEN** no LLM call is made for them

### Requirement: The card says what the thread is about
A teammate's card SHALL show the title and project of the thread they are working on, when the thread has a
title.

#### Scenario: Knowing what Leo is doing
- **WHEN** Leo works on a thread titled "Fix Safari export button" in Mobile App
- **THEN** Leo's card shows "Fix Safari export button" and Mobile App

### Requirement: Real hand-offs still show on the helper
When a thread hands work to a helper whose role is on the team, the office SHALL show that work on that
teammate, whichever teammate holds the thread.

#### Scenario: Leo's thread asks Priya for a review
- **WHEN** the thread on Leo hands work to the Reviewer helper
- **THEN** the office shows Leo handing off and Priya working on the review

### Requirement: A finished cloud thread frees its seat
A cloud thread SHALL let go of its teammate or extra when it has finished: it has reported back with no question
for the owner, it is not blocked, it is not working, and no helper is still working for it. A thread that never
reports an ending SHALL keep its seat until it has sent nothing for 30 minutes, as before.

#### Scenario: A thread that never says it is done
- **WHEN** a cloud thread stops sending notes without ever reporting back
- **THEN** it keeps its seat for 30 quiet minutes and then lets go

#### Scenario: Still working
- **WHEN** a cloud thread is thinking, using a tool, or has a helper working for it
- **THEN** it keeps its seat, however long since its last note under the existing quiet rules

#### Scenario: A question or an approval
- **WHEN** a cloud thread ended its turn on a question for the owner, or is blocked waiting for an approval
- **THEN** it keeps its seat and is not treated as finished, and it lets go after 30 quiet minutes as today

#### Scenario: A pull request waiting for sign-off
- **WHEN** a cloud thread reported back with its pull request and the pull request waits for the owner's sign-off
- **THEN** the thread's seat frees after the 2 minutes, and the row keeps asking the owner for the sign-off

#### Scenario: Nothing else changes for the row
- **WHEN** a thread's seat frees
- **THEN** its row stays in the Threads panel with the same words, and nothing new is added to Needs you

### Requirement: How soon a finished thread lets go
A thread that is over (ended, resolved, or its pull request merged) SHALL free its seat at once. A thread that only
gave a plain report SHALL free its seat after 2 minutes without news.

#### Scenario: A plain report
- **WHEN** a cloud builder thread reports back with no question and sends nothing for 2 minutes
- **THEN** its seat is free and the next thread in line can sit down

#### Scenario: The thread is over
- **WHEN** a cloud thread's pull request is merged, or the thread is resolved, and it has sent no news since
- **THEN** its seat frees at once, without waiting 2 minutes

### Requirement: An unanswered question or prompt lets go after four hours
A thread on the owner's own computer that waits for the owner (a question, an approval, or a permission prompt) and
has sent no news for 4 hours SHALL free its seat. Before that it SHALL keep it, however busy the line is.

#### Scenario: A permission prompt left alone
- **WHEN** five Builder threads wait on permission prompts with no news for 4 hours and a new thread needs a Builder
- **THEN** the five seats are free and the new thread is seated at once, with no line row

#### Scenario: Still within four hours
- **WHEN** a thread has waited on a permission prompt for 3 hours
- **THEN** it keeps its seat, and a thread that needs the role waits in line as before

#### Scenario: The owner answers late
- **WHEN** the owner answers a prompt after the seat was freed
- **THEN** the thread sits down again, as a thread that speaks again does

### Requirement: An archived thread holds no seat
A row that is in the Archive, for any reason, SHALL NOT hold a teammate or an extra seat. Its seat SHALL be free from
the moment it is archived. Coming home from the Archive SHALL NOT bring a seat back by itself: the thread sits down
only when it speaks again.

#### Scenario: Archived as quiet
- **WHEN** five Builder rows are moved to the Archive as "no news" and a new thread needs a Builder
- **THEN** the new thread is seated at once, and no row says "Waiting for a Builder"

#### Scenario: Archived with a merged pull request
- **WHEN** a thread's pull request merges and its row goes to the Archive
- **THEN** its seat is free even if the thread had not reported back

#### Scenario: A row comes home
- **WHEN** an archived thread speaks again
- **THEN** its row comes home and the thread takes a seat like any thread that speaks again, or joins the line only
  if none is free

### Requirement: A thread that speaks again sits down again
A cloud thread that gave news after its seat was freed SHALL take a seat again: its previous teammate if that
person is free, otherwise a free teammate with its role, otherwise a free extra seat within the extras limit. Only
when none is free SHALL it join the line, at the back, counting its wait from the moment it spoke again.

#### Scenario: Back to the same desk
- **WHEN** a finished builder thread gets a follow-up and its earlier teammate is still free
- **THEN** it sits with the same person again and the card says it is working

#### Scenario: The seat was taken
- **WHEN** a finished thread speaks again after another thread took its seat and no builder is free
- **THEN** it joins the line behind the threads already waiting and shows "Waiting" from the moment it spoke again

#### Scenario: Ended and continuing straight away
- **WHEN** a thread reports back and sends news again within 2 minutes
- **THEN** it never lost its seat, nothing moves, and nobody in line is seated

### Requirement: Freed seats go to the line in order
When seats free up, the threads waiting in line SHALL be seated first come first served, as the line already works,
and every thread that is seated SHALL leave the line in the same moment its seat is given.

#### Scenario: Several threads finish together
- **WHEN** three threads finish within the same minute and three threads wait for builders
- **THEN** the three waiting threads are seated in the order they began waiting, and none of them is shown as
  waiting afterwards

#### Scenario: One seat, three waiting
- **WHEN** one seat frees while three threads wait
- **THEN** the first in line takes it, the second becomes "first in line" and the third becomes "2nd in line"

#### Scenario: A freed extra seat
- **WHEN** an extra's thread finishes while a thread for another role waits because all extra seats were taken
- **THEN** the waiting thread gets an extra for its role, and the number of extras never goes over the limit

#### Scenario: The same role stays on
- **WHEN** an extra's thread finishes and the next thread in line needs the same role
- **THEN** the extra stays on for it, with no walk out

### Requirement: Late news never moves someone who already sits
News that reaches the office late SHALL be placed at the time it was made, so an ending that arrives late frees
the seat from then on. It SHALL NOT take a seat away from a thread that is already sitting, and SHALL NOT put a
thread back in the line after it was seated.

#### Scenario: A late ending
- **WHEN** a thread's report back arrives 10 minutes after it was made, and meanwhile the thread's seat was held
- **THEN** the seat is free from now, and nobody who sits is moved

#### Scenario: A late note from a thread that has continued
- **WHEN** an old "reported back" note arrives after the same thread has already sent newer news
- **THEN** the thread is still working and keeps its seat

### Requirement: An extra leaves when their thread is done
An extra SHALL leave the office when their thread has finished (its seat frees as described above), or after 30
minutes without news from it when it never reports an ending. A thread that is waiting for the owner SHALL keep its
extra for up to 4 hours of silence on the owner's own computer (30 minutes in the cloud). When an extra leaves, the office SHALL go back to only its regular team and the
extras still working.

#### Scenario: The thread ends
- **WHEN** the thread an extra builder joined for ends
- **THEN** the extra says they are finished, leaves, and the Teammates view no longer lists them

#### Scenario: A plain report
- **WHEN** the thread an extra joined for reports back with no question and sends nothing for 2 minutes
- **THEN** the extra says they are finished and leaves, unless the next thread in line has their role

#### Scenario: A quiet thread
- **WHEN** the thread has sent no news for 30 minutes and never reported back
- **THEN** the extra leaves as if the thread had ended

#### Scenario: A thread waiting for the owner
- **WHEN** the thread has waited for the owner's answer for two hours
- **THEN** the extra is still there, and still shown as waiting for the owner

#### Scenario: Waiting for four hours
- **WHEN** a thread on the owner's own computer has waited for the owner for 4 hours with no news
- **THEN** the extra leaves and the extra seat is free

#### Scenario: Back to the original team
- **WHEN** the last extra of a role leaves
- **THEN** that role has only its regular teammate again
