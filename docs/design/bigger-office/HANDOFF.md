# Hand-off: bigger office (UX designer to Builder)

Owner approved the 3D prototype on 2026-12-09 and chose **4 extras for each role** (50 seats, calm line from 45).

- Prototype: <https://claude.ai/artifact/XDbeNwgAsyqV3eDvACB5wc>. Pictures and the checked points: `docs/design/README.md`.
- Layout numbers for the table: `openspec/changes/bigger-office/design.md`, section "Layout from the 3D check".
- Direction: east, no mirroring. Move the east park items once (bench, three trees, flowers) to x 58 and beyond.
- **Order:** the extras limit must count per role first (temporary teammates change still says 4 in total). Then tasks
  1 to 3 (pure code), then 4.2 onward.
- Match the prototype: dark name pills, orange "Needs your OK" bubble, glass walls on the camera side, role-colour
  rugs and rails, floor signs that face the camera and grow when zoomed out (capped to the pod width), faint squares
  for free pod places, a leaning stool at each standing desk.
- Not copied from the prototype: its plain meshes. Use instanced desks, stools and rings (task 4.3) and run the
  50-person frame-time check (5.1).
- Walking code must treat the standing desks as obstacles.
- Design check: photograph every state against the pictures in `docs/design/bigger-office/` and name differences.
