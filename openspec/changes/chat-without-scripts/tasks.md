## 1. Design

- [x] 1.1 Prototype v6: chat shows life log lines, a fun-token exchange and an invite; no written lines (design check)

## 2. Remove the script

- [x] 2.1 Web: remove written exchanges, the exchange chooser and the written path in talk, with their tests
- [x] 2.2 Withdraw `real-conversations`; move "conversations read together" into this change; drop the written-lines fallback from `tokens-and-budgets`

## 3. Real log and paid talk

- [x] 3.1 Web: life move lines in the chat (arrive at a spot, ping-pong, clock out), no echo, test first
- [x] 3.2 Web: a conversation has lines only from the model; silent when none come; bubbles only for model lines, test first
- [x] 3.3 Core/server: the banter prompt carries the local time of day, including night, test first
- [x] 3.4 Core/server/web: invites, one model line charged to the inviter, the move happens either way, test first
- [x] 3.5 e2e: with the budget off, two free agents meet and the chat shows only log lines; design shots updated
- [x] 3.6 Docs: what the chat shows, and that talk needs the fun budget

## 4. Check

- [ ] 4.1 (You) Leave the office open for an evening and read the chat: only real moves and fun-token lines
