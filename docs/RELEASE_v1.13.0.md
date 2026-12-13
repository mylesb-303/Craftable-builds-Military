# Cavira Craftable Builds (Military) — v1.13.0 "Hidden Mountain Base"

There is a new tablet tab, **Hidden Mountain Base**, with three fighter-only builds. Existing IDs, UUIDs and builds are unchanged. Navy is untouched.

| Build | Size (x×z×y) | Notes |
|---|---|---|
| Mountain Fighter Hangar (Tunnel) | 87×72×18 | Tunnel hangar for 4 fighters, placed in excavation mode |
| Hidden Fighter Strip | 27×48×6 | Camouflaged fighter strip; snaps to the hangar mouth and end to end |
| Hidden Strip Turn Pad | 47×47×6 | Turnaround pad that ends the strip; jets turn 180° and take off back out |

## Mountain Fighter Hangar
- **Excavation mode:** only the tunnel and its 2-block reinforced lining are written. The mountain around it is left as it is, so you can dig it into a real mountain or build it in the open and cover it.
- **Main tunnel:** 27 wide with an arched roof up to 14 high and a lit yellow centreline.
- **Bays:** 4 side bays (28 deep × 23 wide × 10 high). Each has a lead-in line, stop bar, hazard edge, floor and ceiling lights, and tool lockers set into the back wall.
- **Rear rooms:** a flight control room (screen wall, 4 consoles, door control), a pilot ready room (briefing) and an armoury.
- **Blast door:** two leaves, 27 wide × 10 tall and 2 thick. The inner face is iron with hazard-striped leading edges; the outer face is rock strata so it blends into the mountain when shut. The leaves slide sideways into pockets in the rock.
- **Door controls:** three redstone lamps with a lever on top of each: outside the door, inside the door and in the control room. The door opens while **any** lamp is powered and closes when all are off. Anything you wire to a lamp also works: buttons with a delay, pressure plates, daylight sensors, observers and so on.
- **Safety:** the door will not close on a player, mob or vehicle in the doorway. It never overwrites blocks you put in its path. It remembers whether it was open or shut after a reload, and stops itself if the hangar is undone or demolished.

## Engine and tests
- `blast_doors.js`: a persistent door controller (world dynamic property, cheap lamp polling, about 110 block writes per slide step).
- `doorcheck.mjs`: a simulation in all 4 rotations (open, pockets, obstruction, close-to-identical, reload, removal). Added to CI.
- `snapcheck2.mjs`: now 76 checks, including hangar ↔ strip ↔ turn pad and family separation from taxiways.
