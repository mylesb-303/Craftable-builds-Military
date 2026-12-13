# Cavira Craftable Builds (Military) — v1.13.1 "Hidden Mountain Base" (one build)

The v1.13.0 tunnel hangar, hidden strip and turn pad are replaced by a single build. The Hidden Mountain Base tab now offers:

| Build | Size (x×z×y) | Runway between the doors |
|---|---|---|
| Hidden Mountain Fighter Base | 105×233×25 | 160 blocks |
| Hidden Mountain Fighter Base (Long Runway) | 105×313×25 | 240 blocks |

You choose the runway numbers when you place it (default 27/09).

## Layout (back to front)
- **Rear rooms:** a control room (screen wall, consoles and a lever for each door), a pilot ready room and an armoury.
- **Back hangars B1–B4:** arranged round a domed hub with a turntable and turning circle in the middle, and lit lead-in lines from each bay onto the turntable.
- **Runway door:** 37 wide × 14 tall, iron with hazard stripes, between the hub and the runway hall.
- **Glass viewing bridge:** spans the hall directly above the runway door. Jets pass 14 blocks clear underneath. It has a full-height glass front, a glass floor strip, observer seats and consoles, and its own door levers. A 2-wide stair leads up from the hall floor on each side.
- **Runway hall:** a 37-wide, 21-tall enclosed tunnel over the whole runway, built like a fighter runway. It has piano keys, runway numbers at both ends, a centreline and warm edge lights, plus ceiling beams, light panels and wall lights.
- **Side hangars A1–A4:** open straight onto the runway, with big A1–A4 lettering, hazard headers, red lights, lead-in lines, gantry rails and crates.
- **Mountain door:** 37 wide × 20 tall in the cliff face. Its outer face is rock with a mountain-peak pattern that slides with the leaves, set in a recessed stone portal with warm overhang lights and ledge lights. There is no hazard paint on the cliff side.
- **Personnel walkway:** links hangar B4 to the hall, so crews can reach the hall and the bridge while the runway door is shut.

## Doors
- **What opens a door:** a door is open while any of its lamps is powered (levers at each side, in the control room and on the bridge, or your own redstone). You can also open it from the new tablet page **Base Blast Doors**.
- **Tablet options:**
  - **Open:** stays open until you close it.
  - **Close:** shuts the door.
  - **Launch cycle:** opens, waits for an aircraft to pass, then closes 3 s after the doorway is clear, or after 60 s if nothing comes through.
  - **Launch:** runs a launch cycle on both doors.
- **Safety:** doors never close on anything in the doorway and never overwrite player blocks. They keep their state across reloads and drop out when the base is undone.
- **v1.13.0 hangars:** any already built still work, and their door records migrate automatically.

## Engine and tests
- `door_geometry.js`: shared door geometry.
- `blast_doors.js`: now supports multiple door types and doors per build, plus tablet control and launch cycles.
- `doorcheck.mjs`: covers both doors in 4 rotations, the tablet commands, launch cycles, reloads, removal and legacy migration.
- Sectioned building matches whole-build output exactly (`blockDiff=0`).
