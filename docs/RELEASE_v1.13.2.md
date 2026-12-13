# v1.13.2 — Fix: script watchdog crash when building the Hidden Mountain Fighter Base

**Symptom:** "10005 ms hang detected … Unhandled critical exception of type 'Hang'", after which the world shuts down while constructing the base.

**Cause:** every builder runs inside a single script tick. The base's builder worked out its tunnel walls with a full 3D grid and three-axis dilation over about 340,000 cells per section. In Node that took 84–94 ms per section, against 16 ms for the heaviest other build. On console the script engine runs far slower, which pushed a single tick past Bedrock's 10-second watchdog.

**Fix:**
- **Height map instead of a 3D grid:** every hollow in the base is a vertical column from the floor up, so the interior is now a 2D height map. The lining comes from 3×3 and 5×5 max filters over it, and blocks are written only where they are actually needed.
- **Shorter build sections:** the base now builds in 32-row sections. A new `sectionLen` option on the structure controls this; nothing else changes. The base builds in 8 sections (the long version in 10).
- **Result:** the worst section now takes 11.9 ms (the long version 9.7 ms), below the existing fighter runway's 15.7 ms. The finished build is the same layout as in v1.13.1.

**New CI check:** `btime.mjs` times every build's builder per section and fails anything over 40 ms. It flags the v1.13.1 builder (84 and 94 ms) and passes the new one.
