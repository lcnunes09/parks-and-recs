# Tasks

## 1. Relay

- [ ] 1.1 Test then add the computer key and the `device` field; stamp origin by key; strip origin from cloud notes (verify: "A cloud note pretends to be your laptop")
- [ ] 1.2 Test then accept batches of up to 20 notes per request with the computer key (verify: relay tests)

## 2. Office server

- [ ] 2.1 Test then read `OFFICE_DEVICE`, `OFFICE_RELAY_COMPUTER_KEY` and an install id from `office.env` (verify: "Sharing not set up")
- [ ] 2.2 Test then forward own notes to the relay in batches, best-effort, without the topic (verify: "The topic stays home", "Relay down")
- [ ] 2.3 Test then skip own notes when collecting, and refuse a name another computer uses (verify: "Reading its own note back", "Same name on two computers")

## 3. Core and page

- [ ] 3.1 Test then keep `device` per session and show the most urgent session across computers (verify: "One agent on two computers")
- [ ] 3.2 Test then show "Runs on <device>" on the card and in the Control tower, and list both sessions (verify: "Runs on Laptop")
- [ ] 3.3 Browser test: a note from another computer shows in the office (verify: "Work on the laptop shows on the desk PC")

## 4. Docs and owner checks

- [ ] 4.1 Turn `docs/cloud-crew.md` into the relay guide with a "Share between your computers" section, and add "A second computer" to `docs/install.md` (verify: docs reviewed in the pull request)
- [ ] 4.2 Owner check: both computers show the same Needs you within seconds (verify: owner confirms)
