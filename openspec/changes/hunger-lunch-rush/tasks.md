# Tasks

## 1. Life model

- [ ] 1.1 Test then add hunger as a fifth need, with `decay` looping over the needs table (verify: "Work is tiring")
- [ ] 1.2 Test then let a spot fill several needs at a rate; café fills coffee and a little hunger (verify: "Needs fill up", "A snack at the café")
- [ ] 1.3 Test then add the lunch table spot and its seats, with paths to it staying outside the walls (verify: "Lunch fills hunger", path tests)
- [ ] 1.4 Test then add `lunchRush(minuteOfDay)` and pass the local minute of the day into `step` (verify: "Lunchtime" over a seeded hour, "Mid-morning")
- [ ] 1.5 Test that work still wins at the lunch table (verify: "Work still wins at lunch")
- [ ] 1.6 Test then pick a food with the seeded random source on sitting down at the lunch table, and clear it on leaving (verify: "Eating lunch")

## 2. Drawing and the card

- [ ] 2.1 Draw the picnic table in the park and the food bubble (verify: screenshot)
- [ ] 2.2 Test then show five bars and the "At the lunch table" place on the agent card (verify: "Reading needs")
- [ ] 2.3 Pass a fixed time (10:00) in the design check so its screenshots stay comparable (verify: design-shots in CI)

## 3. Docs

- [ ] 3.1 Mention hunger and the lunch rush in the install docs' "what you will see" (verify: docs reviewed in the pull request)
