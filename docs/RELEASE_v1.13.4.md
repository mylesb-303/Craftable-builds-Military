# v1.13.4 — Hidden Mountain Fighter Base: glass viewing bridge

- **Fully glazed viewing bridge:**
  - The bridge across the tunnel is now an enclosed glass box: glass floor, glass end walls and a glass roof. Where the arch comes down lower than the roof, the tunnel wall closes it off.
  - It is a viewing platform only: the seats and consoles are gone, and the mountain door lever is set into the glass floor.
  - The deck is 8 blocks up, so jets taxi underneath it.
- **Ladders instead of stairs:** each side has a single 1-block column with a ladder that climbs through a hole in the glass floor. The stairs have been removed. The ladders sit 11 blocks from the centreline, outside the wingspan clearance.
- **Same ceiling height throughout:** the tall section over the bridge is gone. The tunnel is a 16-high arch from the hub all the way to the mountain door.
- **Still the same:** the door, hangars (B1–B4, A1–A8), rooms and controls are unchanged.

**Checks:** all builds build in all 4 facings, the door simulation passes, building in sections gives an identical result, aircraft clearance is clear (including under the bridge, up to 7 blocks above the floor), lighting leaves 0 dark spots, and each section builds in 22–28 ms against the 40 ms budget. I also checked the ladder columns and the space at the top of each ladder.
