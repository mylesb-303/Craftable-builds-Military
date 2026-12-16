# Cavira Craftable Builds (Military) — v1.15.0 "Three-Level Base"

## Hidden Mountain Fighter Base: three levels, 24 underground hangars
The runway level is unchanged: the runway tunnel (160 or 240 blocks), side hangars A1–A8, the glass viewing bridge with ladders, the mountain door that sinks into the ground, and the domed lift hall.

**Hangar level 1** (24 blocks below the runway):
- The domed lift lobby and a longer hangar corridor with **8 hangars, B1–B8** (4 each side).
- The 2-wide stair tunnel up to the lift hall, as before.
- A 2-wide switchback staircase at the far end of the corridor, down to level 2.

**Hangar level 2** (48 blocks below the runway):
- Lift lobby and corridor with **8 hangars, C1–C8**.
- The **command centre** (map room with the item-frame map table, operations room with the lift button and door lever) and the **support wing** (briefing, mess, armoury, bunks) now live down here, the deepest and safest part of the base.

**Aircraft lift: now stops at every level**
- Stops: runway level, hangar level 1, hangar level 2.
- The button beside the lift **at each level calls the lift to that level**. It passes through the other levels without stopping.
- The command centre button sends it up to the runway, or down to level 2 when it is already at the top.
- Tablet → Base Blast Doors → Aircraft lift now lists each level ("Go to the hangar level 1", and so on).
- Iron-bar rails guard the open shaft at every level the lift is not at. They drop briefly as it passes through a level.
- Anything standing on the platform rides with it, as before.

**Placement:** the base now digs **about 51 blocks below the runway** (it was 30). Build it with the runway floor at about y 15 or higher, so level 2 stays above the bottom of the world.

**Older bases:** a mountain base built with v1.14 keeps its blocks, but its door and lift stop responding. Build a fresh one.

## Deep bunkers: obsidian core
- Every outer wall, floor and roof of all four bunkers is now a **3-block shell**: grey concrete inside, **obsidian in the middle**, deepslate outside. That includes the stairwells, rooms, escape shafts and the blockhouse.
- The blockhouse stays earth-covered on the outside, with a concrete front. Obsidian only shows round the edges of the firing slits.
- Thin walls between two rooms keep their concrete finish on both faces.

## Engine
- The underground digger can now dig a 3-block shell. Where two rooms' walls overlap, it always keeps the inside finish, whatever order the rooms are dug in. This also removes some patches of the wrong wall block on the base's thin walls.
- Lifts can have any number of stops. Lift records from v1.14 are read correctly (up = top stop, down = bottom stop).
