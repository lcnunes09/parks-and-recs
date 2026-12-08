# Relay health: design notes

The full, clickable drawing is section 10 of the "Team Area Threads" artifact. The picture here is a reduced check
render (sample numbers, no keys) of the same markup, one row per state: Fine, Heads-up, Warning (after getting
worse the same day), Unavailable (cannot reach) and Read key refused. Each row shows Team, the Threads panel and the
Control tower.

- Team: a pill "Relay: <level>" on the Cloud crew heading. It opens the Control tower card. Never orange.
- Control tower: a Relay health card with the level, what it means, three meters (requests, rows read, rows stored)
  with ticks at 50% and 80%, when the counts start again, the Cloudflare line and when the office last asked.
- Threads panel: one orange row in a "Relay" group, once per level per day, with Show me. It counts in the Needs
  you number and brings no lantern, dog or sound. It clears by itself when Fine or on a new day.
- Every level has a word and its own mark, so colour is never the only sign.
- A refused read key shows no level and raises no item. With no relay, nothing is drawn.
