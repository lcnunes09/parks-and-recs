# Tasks

## 1. Writers and the composite (test first)

- [x] 1.1 Failing tests: `LocalWriter` parses a good answer, treats bad JSON and a length stop as failed/incomplete, honours the timeout, sends only the shared prompt text
- [x] 1.2 Implement `LocalWriter`; tests pass
- [x] 1.3 Failing tests for `ChooseWriter`: off = paid only; backup uses local when paid throws, has no key, or is out of room; replace uses local first and paid second; nothing available = written lines
- [x] 1.4 Implement `ChooseWriter`; `fun-office` builds the budget when only Local fun is available; tests pass

## 2. Free of charge and limits (test first)

- [x] 2.1 Failing tests: a local call changes no purse; calls are counted per day; one request at a time; cadence and daily cap hold
- [x] 2.2 Implement the free charge flag, call counting and the one-slot queue; tests pass

## 3. Safety (test first)

- [x] 3.1 Failing tests: loopback-only address check (127.x, `::1`, `localhost` ok; a LAN or public address refused); banned-pattern filter for every writer; local request body equals the paid prompt text
- [x] 3.2 Implement the address check and the filter in core; tests pass

## 4. Health and settings (test first)

- [x] 4.1 Failing tests: probe states (ready, model missing, down), probe rate, chip state derivation, switch and mode stored per computer, off by default, change broadcast
- [x] 4.2 Implement the probe, settings store and endpoints (local-only check like other settings); tests pass

## 5. Page (test first)

The page is built: card, both switches, first-time panel, mode choice, facts, Check, setup guide, fixed note, all five Not available reasons ("too slow" after a call runs out of time, "answers not usable" after an answer that could not be used; each rests for five minutes or until Check), the "local" mark on chat lines, phone layout and design check screenshots.

- [x] 5.1 Failing tests: Control tower card (switch, mode, chip, lines today, check button, plain on/off wording), "local" mark on chat lines, fallback shows only the chip
- [x] 5.2 Failing tests: first-time panel opens before anything turns on, Turn on and Not now, the fixed Not available reasons with amber chip and no Needs you entry, greyed rows while off, the fixed firm-rules note with no control, phone layout
- [x] 5.3 Build the card and mark from the approved prototype; design check screenshots, desktop and phone, light and dark (off, first-time panel, ready, writing, not available)

## 6. Guide and owner check

- [x] 6.1 Write `docs/local-fun.md` (setup, check, speed test, stop, remove) and link it from the card
- [ ] 6.2 Owner check on her computer: speed test number shared, daily cap defaults confirmed, switch on and off, Docker stopped = calm fallback
