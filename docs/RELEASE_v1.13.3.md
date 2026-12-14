# v1.13.3 — Rounded Hidden Mountain Fighter Base

## Changes
- **Rounded like the hardened shelter:**
  - The runway is now an arched tunnel, 31 wide and 16 high, with dark ribs every 8 blocks and lights in the crown.
  - Every hangar is a barrel vault and the hub is a dome.
  - The outside of the dig is therefore rounded and much easier to cover with mountain.
- **Smaller:** the tunnel cross-section is about 30% smaller than v1.13.1's 37 × 21 box. Fighters (19-block wingspan) still have clearance to land, take off and climb out of the door.
- **Runway door removed:** the hub opens straight into the runway.
- **Viewing bridge:** it now sits in a taller vault where the hub meets the runway. Its deck is 11 blocks up, so jets taxi underneath. It has a glass front, a glass floor strip, observer seats and a door lever, and a 2-wide stair leads up on each side.
- **Mountain door is now a lift door:**
  - It is an arched door, 31 wide and 16 high, that sinks into a pit under the floor when it opens.
  - Fully open, its top sits flush with the runway, so jets roll straight over it.
  - Its outer face is rough rock that moves with the door. It sits behind a rough rock portal with an irregular rock lip, with no lights or paint outside.
- **Side hangars on both sides of the runway:** A1–A4 on the west and A5–A8 on the east, each with a yellow floor label, lead-in line, gantry rails, lockers and crates. The back hangars B1–B4 are still round the turntable.
- **Sizes:**
  - Standard: 105 × 234, with a 160-block runway.
  - Long: 105 × 314, with a 240-block runway.
  - Both are dug with the floor at ground level, plus the door pit below it.

## Engine
- **Lift doors:** `door_geometry.js` now supports lift doors (`kind: "lift"`), where each column follows the arch and lowers into a pit until it is flush with the floor.
- **Door controller:** `blast_doors.js` no longer depends on which kind of door it is driving.
- **Door records:** door records now carry a geometry version. Records from a v1.13.1/1.13.2 base (old two-door layout) are ignored rather than driving the wrong blocks. The v1.13.0 hangar still works.
- **Speed:** builder time per section is about 13–20 ms, within the 40 ms budget.
