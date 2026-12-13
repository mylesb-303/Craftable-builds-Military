// v1.13: blast door simulation — opens from a lit lamp, slides into the pockets, waits for
// entities in the doorway, closes back to exactly the built door, never overwrites player
// blocks, survives reloads, and removes itself when the hangar is gone. All 4 rotations.
import { MockDimension, system, world, BlockPermutation } from "@minecraft/server";
let tick;
system.runInterval = (f) => { tick = f; return 1; };
const { installBlastDoors, registerBlastDoor } = await import("./scripts/blast_doors.js");
const { runBuilder } = await import("./scripts/main.js");
const { BLAST_DOOR, DOOR_SPAN, MOUNTAIN_SIZES } = await import("./scripts/structures/mountain_base.js");
const { toWorldLocation } = await import("./scripts/placement.js");
installBlastDoors();
const SIZE = MOUNTAIN_SIZES.mountain_fighter_hangar;
let bad = 0;
const check = (label, cond) => { if (!cond) { bad++; console.log("FAIL " + label); } };
for (const rot of ["south", "west", "north", "east"]) {
  const dim = new MockDimension();
  globalThis.__dim = dim;
  let entities = [];
  dim.getEntities = () => entities;
  world._props.clear();
  const o = { x: 1000, y: 70, z: -400 };
  runBuilder("mountain_fighter_hangar", dim, o, rot, "standard", {});
  globalThis.__worldLoad();
  registerBlastDoor("mountain_fighter_hangar", dim, o, rot);
  const L = (x, y, z) => toWorldLocation(o, { x, y, z }, SIZE, rot);
  const id = (x, y, z) => dim.getBlock(L(x, y, z)).typeId;
  const doorState = () => {
    const out = [];
    for (const z of BLAST_DOOR.z) for (let y = BLAST_DOOR.y1; y <= BLAST_DOOR.y2; y++) for (let x = DOOR_SPAN[0]; x <= DOOR_SPAN[1]; x++) out.push(id(x, y, z));
    return out.join("|");
  };
  const built = doorState();
  const run = (n) => { for (let i = 0; i < n; i++) tick(); };
  const doorwayClear = () => { for (const z of BLAST_DOOR.z) for (let y = BLAST_DOOR.y1; y <= BLAST_DOOR.y2; y++) for (let x = BLAST_DOOR.west.x1; x <= BLAST_DOOR.east.x2; x++) if (id(x, y, z) !== "minecraft:air") return false; return true; };
  const solidCount = () => doorState().split("|").filter((t) => t !== "minecraft:air" && !t.includes("light_block")).length;
  const n0 = solidCount();
  check(`${rot}: built shut, ${n0} door blocks`, n0 === 2 * 27 * 10);
  for (const s of BLAST_DOOR.sensors) check(`${rot}: sensor lamp + lever`, /redstone_lamp/.test(id(s.x, s.y, s.z)) && id(s.x, s.y + 1, s.z) === "minecraft:lever");
  run(40);
  check(`${rot}: stays shut with levers off`, doorState() === built);
  // a player block in the west pocket must survive
  const pk = L(16, BLAST_DOOR.y1 + 4, BLAST_DOOR.z[0]);
  dim.getBlock(pk).setPermutation(BlockPermutation.resolve("minecraft:gold_block"));
  const lamp = BLAST_DOOR.sensors[1];
  dim.getBlock(L(lamp.x, lamp.y, lamp.z)).setPermutation(BlockPermutation.resolve("minecraft:lit_redstone_lamp"));
  const w0 = dim.writes;
  run(BLAST_DOOR.steps * 3 + 6);
  const writes = dim.writes - w0;
  check(`${rot}: opens fully (doorway clear)`, doorwayClear());
  check(`${rot}: player block in pocket kept`, dim.getBlock(pk).typeId === "minecraft:gold_block");
  check(`${rot}: leaves stored in pockets (${solidCount()} blocks)`, solidCount() === n0); // gold block replaces one leaf cell
  check(`${rot}: cheap steps (${writes} writes over ${BLAST_DOOR.steps} steps)`, writes / BLAST_DOOR.steps < 150);
  // reload mid-state: record persists with k
  const saved = JSON.parse(world.getDynamicProperty("cavira:blast_doors"));
  check(`${rot}: open state saved`, saved.length === 1 && saved[0].k === BLAST_DOOR.steps);
  // close with an entity in the doorway: must wait
  dim.getBlock(L(lamp.x, lamp.y, lamp.z)).setPermutation(BlockPermutation.resolve("minecraft:redstone_lamp"));
  entities = [{ typeId: "cavira:f35" }];
  run(60);
  check(`${rot}: waits for aircraft in the doorway`, doorwayClear());
  entities = [{ typeId: "minecraft:item" }];
  dim.getBlock(pk).setPermutation(BlockPermutation.resolve("minecraft:air"));
  run(BLAST_DOOR.steps * 3 + 20);
  check(`${rot}: closes back to the built door`, doorState() === built);
  // reload: a fresh load reads the record back and still works
  globalThis.__worldLoad();
  dim.getBlock(L(BLAST_DOOR.sensors[2].x, BLAST_DOOR.sensors[2].y, BLAST_DOOR.sensors[2].z)).setPermutation(BlockPermutation.resolve("minecraft:lit_redstone_lamp"));
  run(BLAST_DOOR.steps * 3 + 6);
  check(`${rot}: control-room lamp opens it after reload`, doorwayClear());
  // hangar removed (all lamps gone): record drops out
  for (const s of BLAST_DOOR.sensors) dim.getBlock(L(s.x, s.y, s.z)).setPermutation(BlockPermutation.resolve("minecraft:stone"));
  run(10);
  check(`${rot}: record removed when the hangar is gone`, JSON.parse(world.getDynamicProperty("cavira:blast_doors")).length === 0);
  console.log(`${rot}: done (open ${writes} writes)`);
}
console.log(bad ? `DOOR FAIL ${bad}` : "DOOR PASS (4 rotations)");
