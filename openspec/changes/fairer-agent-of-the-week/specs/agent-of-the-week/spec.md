## ADDED Requirements

### Requirement: The star is earned by real working
Each Monday the office SHALL choose the Agent of the Week from the previous Monday-to-Sunday week on this
computer's clock. Each regular teammate SHALL get a share of the team's total on three measures: time spent
working, working turns, and work tokens. The star SHALL be the teammate with the highest average of those three
shares. A tie SHALL go to the teammate whose last reply came earliest.

#### Scenario: Real work beats many short replies
- **WHEN** last week Leo finished 20 turns that used tools and took nine hours, and Priya finished 60 quick replies, only 12 of them using tools, that took under three hours in total
- **THEN** on Monday Leo has the ★

#### Scenario: Tokens not known
- **WHEN** no work tokens were recorded for any teammate last week
- **THEN** the star is chosen from working time and working turns alone, and the contest table says tokens were not known

#### Scenario: A tie
- **WHEN** two teammates have the same average
- **THEN** the one whose last reply came earlier in the week gets the ★

### Requirement: What counts as working
A working turn SHALL be a turn in which the teammate used at least one tool. Time spent working SHALL be the
time from a request arriving to its reply, with each turn counting at most 30 minutes. Work tokens SHALL be
left out of the average, for everyone, when they are not known for the week.

#### Scenario: A forgotten session adds little
- **WHEN** a thread's reply arrives a day after its request
- **THEN** that turn counts as 30 minutes of working time, not 24 hours

#### Scenario: A chat-only reply
- **WHEN** a teammate answers a question without using any tool
- **THEN** the reply adds to nothing but its short working time, and not to working turns

### Requirement: No star without a real contest
The office SHALL give no Agent of the Week for a week in which one teammate did more than three quarters of
the team's work, or in which fewer than two teammates each had at least five working turns. It SHALL say so in
one short line in the chat, and it SHALL NOT start a bonus or write a thank-you.

#### Scenario: Everything was on Sam
- **WHEN** Sam did 90 percent of last week's working time, working turns and work tokens
- **THEN** on Monday nobody gets a ★, the chat says "No Agent of the Week: one teammate did nearly all the work", and no bonus is started

#### Scenario: Only one teammate worked
- **WHEN** only Leo had five or more working turns last week
- **THEN** nobody gets a ★

#### Scenario: A close week
- **WHEN** Leo did 45 percent of the work and Priya 40 percent
- **THEN** there is a contest, and the higher average gets the ★

### Requirement: Only regular teammates compete
Extra teammates, scheduled shift characters and Codex SHALL NOT be counted in the contest and SHALL NOT get a
★. Their work SHALL still show everywhere else it shows today.

#### Scenario: An extra teammate works a lot
- **WHEN** an extra teammate had the most working time last week
- **THEN** the ★ goes to the regular teammate with the highest average, and the extra's work is not part of the shares

### Requirement: The thank-you says why
When a star is chosen, the winner's thank-you and card SHALL state the real facts from the contest: their working
time, working turns and the number of days they worked. They SHALL NOT claim anything the office cannot know,
such as quality or merged work.

#### Scenario: The thank-you
- **WHEN** Leo wins with 11 hours of working time, 63 working turns over four days
- **THEN** his chat line and card mention those facts and nothing about pull requests or quality

### Requirement: The owner can see how it was decided
The Tokens tab SHALL show last week's contest: for each regular teammate their working time, working turns and
work tokens, and either the winner or the reason nobody won. It SHALL be shown for the whole week the star
holds, and be the same on every computer that has the same notes.

#### Scenario: Looking at the contest
- **WHEN** the owner opens the Tokens tab on Tuesday
- **THEN** she sees a row per teammate with last week's three numbers, the ★ on the winner, and the sentence explaining the choice

#### Scenario: A week with no star
- **WHEN** nobody won last week
- **THEN** the table still shows each teammate's numbers, with the line "No Agent of the Week" and its reason

### Requirement: Choosing the star costs nothing
Choosing, or not choosing, the star SHALL cost 0 tokens. Only the thank-you line, when there is a star, SHALL
be paid from the shared growth pool, as before, and the 2k bonus SHALL keep working as before.

#### Scenario: No star, no spending
- **WHEN** a Monday ends with no Agent of the Week
- **THEN** no model call is made and nothing is charged to any purse
