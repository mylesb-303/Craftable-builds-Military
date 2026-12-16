# Cavira Craftable Builds (Military) — v1.14.0 "Lift and Deep Bunkers"

## Hidden Mountain Fighter Base: now two levels with an aircraft lift
The base is shorter at the back: about 216 blocks long instead of 234 (296 for the Long version, instead of 314). It now goes down instead of back.

**Runway level** (unchanged apart from the back):
- The arched runway tunnel (160 or 240 blocks long), side hangars A1–A8, glass viewing bridge with ladders, and the mountain door that sinks into the ground behind a rock portal.
- The old turntable hub, back hangars and rooms are replaced by a domed **lift hall** with a **25 × 25 aircraft lift** in the middle.

**Aircraft lift:**
- The lift descends 24 blocks, one block per row step (about 5 seconds end to end), carrying everything standing on it: jets, vehicles, players and mobs.
- It works like the Navy carrier lift: passengers are moved with the platform each step, and players riding a jet travel with the jet.
- Iron-bar guard rails rise round the open shaft at whichever level the platform isn't at, and drop again when it arrives.
- Controls:
  - A **button** at each level, beside the lift.
  - A button in the command centre.
  - Tablet → Base Blast Doors → Aircraft lift (Lower / Raise).
  - Each button press sends it to the other level.

**Hangar level** (24 blocks down):
- A domed lift lobby.
- A hangar corridor with **6 hangars, B1–B6**: rounded vaults with lead-in lines, gantry rails, lockers and crates.
- A **command centre**:
  - Map room with an item-frame map table for your filled maps, a screen wall and consoles.
  - Operations room with a screen wall and consoles, plus the lift button and door lever.
- A **support wing**: briefing room, mess, armoury and bunks.
- A **2-wide stair tunnel** between the lift hall and the hangar level, for walking up and down without the lift.

## New: four deep bunkers (new "Deep Bunkers" tab)
Every bunker has:
- An earth-covered blockhouse at ground level with iron-barred firing slits.
- A **blast door that rises out of the ground**. It is controlled by levers outside, inside and down in the bunker, or from the tablet.
- A 2-wide switchback stairwell going **56 blocks straight down** to the bunker.

| Bunker | Footprint | Inside |
|---|---|---|
| Fire Team Bunker | 23 × 36 | Bunks, generator room, common corridor |
| Platoon Bunker | 33 × 46 | Central corridor, bunk room, mess, armoury, comms room |
| Garrison Bunker (Two Levels) | 37 × 50 | Level 1 (56 down): armoury and mess. Level 2 (72 down): barracks, medical bay, generator room, stores. Escape ladder to a hatch behind the blockhouse |
| Command Centre Bunker | 49 × 58 | Level 1: decontamination room and guard armoury. Level 2: big map room with an item-frame map table, operations room, commander's office, comms, bunks, generator. Escape ladder |

## Engine
- **`cavern.js`:** a multi-level digger. Each layer is a set of floor-to-ceiling columns, and floors can vary per column (stairs, ramps, pits). Linings come from cheap 2D filters, never a 3D grid. It is used by the base and the bunkers.
- **Aircraft lift (`platform`):** a new door type in `door_geometry.js` / `blast_doors.js`. It carries passengers, toggles on button presses, and raises and lowers guard rails.
- **Old door records:** v1.13.x mountain bases built before this update keep their blocks, but the door controller ignores their old layout. Rebuild the base to get working doors and the lift.

## Checks
- **Build test:** 85 builds × 4 rotations, 0 failures.
- **Door simulation:** covers the base door, the aircraft lift (descend, carry a jet, leave the rider alone, rails, buttons, tablet, reload) and all 4 bunker doors.
- **Walking access:** checked on both levels of the base, through the stair tunnel and up the bridge ladders, and in every room of all 4 bunkers, including the escape ladders.
- **Aircraft clearance:** the runway, lift hall and all 14 hangars are clear.
- **Lighting:** 0 dark spots.
- **Build time:** at most 18.7 ms per section, under the 40 ms watchdog budget.
- **Sections:** building in sections gives an identical result to building in one go.
