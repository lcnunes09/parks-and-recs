# Spec Delta

## ADDED Requirements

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
