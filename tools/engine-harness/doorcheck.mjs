// v1.13.3: blast door simulation for the Hidden Mountain Fighter Base (arched lift door) and the
// v1.13.0 hangar record format. Opens from a lit lamp, slides into the pockets, waits for
// anything in the doorway, closes back to exactly the built door, never overwrites player
// blocks, survives reloads, tablet Open/Close/Launch-cycle, and drops out when the build
// is gone. All 4 rotations.
import { MockDimension, system, world, BlockPermutation } from "@minecraft/server";
let tick;
system.runInterval = (f) => { tick = f; return 1; };
const { installBlastDoors, registerBlastDoor, nearbyDoorBuilds, commandDoor } = await import("./scripts/blast_doors.js");
const { runBuilder } = await import("./scripts/main.js");
const { BASE_DOORS, BASE_SIZES } = await import("./scripts/structures/mountain_fighter_base.js");
const { doorSpan, doorSteps, doorRows, doorBox, platformRing, platformStops } = await import("./scripts/door_geometry.js");
const { toWorldLocation } = await import("./scripts/placement.js");
installBlastDoors();
const { BUNKER_DOORS, BUNKER_SIZES } = await import("./scripts/structures/bunkers_v2.js");
const BUILDS = [
  { ID: "mountain_fighter_base", SIZE: BASE_SIZES.mountain_fighter_base, DOORS: BASE_DOORS.mountain_fighter_base, at: [52, 4, 100] },
  ...Object.keys(BUNKER_DOORS).map((ID) => ({ ID, SIZE: BUNKER_SIZES[ID], DOORS: BUNKER_DOORS[ID], at: [BUNKER_DOORS[ID][0].x1, 60, BUNKER_DOORS[ID][0].z[0] - 6] }))
];
let bad = 0;
const check = (label, cond) => { if (!cond) { bad++; console.log("FAIL " + label); } };
const lit = BlockPermutation.resolve("minecraft:lit_redstone_lamp"), unlit = BlockPermutation.resolve("minecraft:redstone_lamp");
for (const { ID, SIZE, DOORS, at } of BUILDS) for (const rot of ["south", "west", "north", "east"]) {
  const dim = new MockDimension();
  globalThis.__dim = dim;
  let entities = [];
  dim.getEntities = () => entities;
  world._props.clear();
  const o = { x: 1000, y: 70, z: -400 };
  runBuilder(ID, dim, o, rot, "standard", {});
  globalThis.__worldLoad();
  registerBlastDoor(ID, dim, o, rot);
  const L = (x, y, z) => toWorldLocation(o, { x, y, z }, SIZE, rot);
  const id = (x, y, z) => dim.getBlock(L(x, y, z)).typeId;
  const run = (n) => { for (let i = 0; i < n; i++) tick(); };
  const player = { location: L(...at), dimension: dim };
  DOORS.forEach((d, di) => {
    const tag = `${ID} ${rot} ${d.name}`;
    if (d.kind === "platform") {
      // aircraft lift (v1.15): stops at every level, each level's button calls it there,
      // it carries passengers, rails guard the open shaft at every level it is not at
      const stops = platformStops(d);
      const plat = (y) => { for (let x = d.x1; x <= d.x2; x++) for (let z = d.z1; z <= d.z2; z++) if (/air$/.test(id(x, y, z))) return false; return true; };
      const ring = (y) => platformRing(d).every(([x, z]) => id(x, y, z) === "minecraft:iron_bars");
      const ringOff = (y) => platformRing(d).every(([x, z]) => id(x, y, z) !== "minecraft:iron_bars");
      const atStop = (i) => plat(stops[i].y) && stops.every((st, j) => j === i || !plat(st.y)) && ringOff(stops[i].y + 1) && stops.every((st, j) => j === i || ring(st.y + 1));
      check(`${tag}: ${stops.length} stops, built at the top, shaft open below`, atStop(0) && id(d.x1 + 3, d.yBot, d.z1 + 3) === "minecraft:air");
      for (const s of d.sensors) check(`${tag}: lamp + button at ${s.x},${s.y},${s.z}`, /redstone_lamp/.test(id(s.x, s.y, s.z)) && id(s.x, s.y + 1, s.z) === "minecraft:stone_button");
      run(20);
      check(`${tag}: stays up`, atStop(0));
      const jetStart = L(d.x1 + 6, d.yTop + 1, d.z1 + 6);
      const jet = { typeId: "cavira:f22", location: { ...jetStart }, teleport(l) { this.location = l; }, getComponent: () => undefined };
      const pilot = { typeId: "minecraft:player", location: { ...jetStart }, teleport() { this.moved = true; }, getComponent: (n) => (n === "minecraft:riding" ? {} : undefined) };
      entities = [jet, pilot];
      const press = (si) => { const s = d.sensors[si]; dim.getBlock(L(s.x, s.y, s.z)).setPermutation(lit); run(8); dim.getBlock(L(s.x, s.y, s.z)).setPermutation(unlit); };
      const travel = () => run(doorSteps(d) * 4 + 20);
      const jetAt = (i) => Math.round(jetStart.y - jet.location.y) === stops[i].k;
      const last = stops.length - 1;
      const w0 = dim.writes;
      const bottomBtn = d.sensors.findIndex((s) => s.stop === last);
      press(bottomBtn); travel();
      const per = (dim.writes - w0) / doorSteps(d);
      check(`${tag}: bottom-level button calls it all the way down`, atStop(last));
      check(`${tag}: jet rode down ${Math.round(jetStart.y - jet.location.y)} rows`, jetAt(last));
      check(`${tag}: the pilot (riding) is not teleported separately`, !pilot.moved);
      check(`${tag}: ${per.toFixed(0)} writes per row`, per < 1400);
      check(`${tag}: tablet shows it at the ${stops[last].name}`, nearbyDoorBuilds(player)[0].doors[di].state === `at ${stops[last].name}`);
      for (let i = last - 1; i >= 0; i--) {
        press(d.sensors.findIndex((s) => s.stop === i)); travel();
        check(`${tag}: ${stops[i].name} button calls it up to that level (jet with it)`, atStop(i) && jetAt(i));
      }
      const toggle = d.sensors.findIndex((s) => !Number.isInteger(s.stop));
      if (toggle >= 0) {
        press(toggle); travel();
        check(`${tag}: command button sends it down from the top`, atStop(last));
        press(toggle); travel();
        check(`${tag}: command button brings it back up`, atStop(0) && jetAt(0));
      }
      const rec = nearbyDoorBuilds(player)[0];
      check(`${tag}: tablet lists ${rec.doors[di].stops.join(", ")}`, rec.doors[di].stops.length === stops.length && rec.doors[di].at === 0);
      for (let i = 1; i < stops.length; i++) {
        commandDoor(nearbyDoorBuilds(player)[0].record, di, `stop:${i}`); travel();
        check(`${tag}: tablet sends it to the ${stops[i].name}`, atStop(i) && jetAt(i));
      }
      globalThis.__worldLoad(); run(20);
      check(`${tag}: stays at the bottom after reload`, atStop(last));
      commandDoor(nearbyDoorBuilds(player)[0].record, di, "close"); travel();
      check(`${tag}: tablet raises it`, atStop(0));
      entities = [];
      return;
    }
    const [ya, yb] = doorRows(d), bx = doorBox(d);
    const inRange = (x, y) => d.kind !== "lift" || (y >= d.y0 - d.cols[x - d.x1] && y < d.y0 + d.cols[x - d.x1]);
    const state = () => { const out = []; const [a, b] = doorSpan(d); for (const z of d.z) for (let y = ya; y <= yb; y++) for (let x = a; x <= b; x++) if (inRange(x, y)) out.push(id(x, y, z)); return out.join("|"); };
    const clear = () => { for (const z of d.z) for (let y = bx.y1; y <= bx.y2; y++) for (let x = bx.x1; x <= bx.x2; x++) if ((d.kind !== "lift" || y < d.y0 + d.cols[x - d.x1]) && id(x, y, z) !== "minecraft:air") return false; return true; };
    const solid = () => state().split("|").filter((t) => t !== "minecraft:air" && !t.includes("light_block")).length;
    const steps = doorSteps(d);
    const built = state(), n0 = solid();
    const expect = d.kind === "lift" ? 2 * d.cols.reduce((a, b) => a + b, 0) : 2 * (d.east.x2 - d.west.x1 + 1) * (d.y2 - d.y1 + 1);
    check(`${tag}: built shut (${n0})`, n0 === expect);
    if (d.kind === "lift") check(`${tag}: pit open below the shut door`, d.cols.every((t, i) => id(d.x1 + i, d.y0 - 1, d.z[0]) === "minecraft:air" && id(d.x1 + i, d.y0 - t, d.z[1]) === "minecraft:air"));
    for (const s of d.sensors) check(`${tag}: lamp + lever at ${s.x},${s.z}`, /redstone_lamp/.test(id(s.x, s.y, s.z)) && id(s.x, s.y + 1, s.z) === "minecraft:lever");
    run(40);
    check(`${tag}: stays shut`, state() === built);
    const pk = d.kind === "lift" ? L(d.x1 + 5, d.y0 - 3, d.z[0]) : L(d.west.pocket[0], d.y1 + 4, d.z[0]);
    dim.getBlock(pk).setPermutation(BlockPermutation.resolve("minecraft:gold_block"));
    const lamp = d.sensors[1];
    dim.getBlock(L(lamp.x, lamp.y, lamp.z)).setPermutation(lit);
    const w0 = dim.writes;
    run(steps * 3 + 10);
    const per = (dim.writes - w0) / steps;
    check(`${tag}: opens fully`, clear());
    if (d.kind === "lift") check(`${tag}: open door sits flush with the floor`, d.cols.every((t, i) => id(d.x1 + i, d.y0 - 1, d.z[0]) !== "minecraft:air" && id(d.x1 + i, d.y0 - 1, d.z[1]) !== "minecraft:air"));
    check(`${tag}: player block kept`, dim.getBlock(pk).typeId === "minecraft:gold_block");
    check(`${tag}: leaves in pockets`, solid() === n0);
    check(`${tag}: ${per.toFixed(0)} writes per step`, per < 1000);
    dim.getBlock(L(lamp.x, lamp.y, lamp.z)).setPermutation(unlit);
    entities = [{ typeId: "cavira:f35" }];
    run(60);
    check(`${tag}: waits for aircraft in the doorway`, clear());
    entities = [];
    dim.getBlock(pk).setPermutation(BlockPermutation.resolve("minecraft:air"));
    run(steps * 3 + 20);
    check(`${tag}: closes back to the built door`, state() === built);
    // tablet: open / close
    const rec = nearbyDoorBuilds(player)[0];
    check(`${tag}: tablet finds the build`, rec && rec.doors.length === DOORS.length);
    commandDoor(rec.record, di, "open"); run(steps * 3 + 10);
    check(`${tag}: tablet open`, clear() && nearbyDoorBuilds(player)[0].doors[di].state === "open");
    globalThis.__worldLoad(); // reload keeps the tablet-open state
    run(20);
    check(`${tag}: still open after reload`, clear());
    const rec2 = nearbyDoorBuilds(player)[0];
    commandDoor(rec2.record, di, "close"); run(steps * 3 + 20);
    check(`${tag}: tablet close`, state() === built);
    // launch cycle: opens, aircraft passes, closes ~3 s after the doorway zone is clear
    commandDoor(rec2.record, di, "cycle"); run(steps * 3 + 10);
    check(`${tag}: cycle opens`, clear());
    entities = [{ typeId: "cavira:f35" }]; run(40);
    entities = []; run(30);
    check(`${tag}: cycle holds briefly after the pass`, !(state() === built));
    run(60 + steps * 3 + 20);
    check(`${tag}: cycle closes behind the aircraft`, state() === built);
    // cycle with nothing passing closes on its own after 60 s
    commandDoor(rec2.record, di, "cycle"); run(1300 + steps * 3 + 20);
    check(`${tag}: idle cycle times out`, state() === built);
  });
  for (const d of DOORS) for (const s of d.sensors) dim.getBlock(L(s.x, s.y, s.z)).setPermutation(BlockPermutation.resolve("minecraft:stone"));
  run(10);
  check(`${rot}: record removed when the base is gone`, JSON.parse(world.getDynamicProperty("cavira:blast_doors")).length === 0);
  console.log(`${ID} ${rot}: done`);
}
// v1.13.0 record (no type, single k) still loads as the mountain hangar
world._props.set("cavira:blast_doors", JSON.stringify([{ dim: "minecraft:overworld", origin: { x: 0, y: 70, z: 0 }, rotation: "south", k: 5 }]));
globalThis.__dim = new MockDimension();
globalThis.__worldLoad();
const legacy = nearbyDoorBuilds({ location: { x: 0, y: 70, z: 0 }, dimension: globalThis.__dim });
check("v1.13.0 record migrates", legacy.length === 1 && legacy[0].name === "Mountain Hangar" && legacy[0].doors.length === 1);
world._props.set("cavira:blast_doors", JSON.stringify([{ type: "mountain_fighter_base", dim: "minecraft:overworld", origin: { x: 0, y: 70, z: 0 }, rotation: "south", doors: [{ k: 0 }, { k: 0 }] }]));
globalThis.__worldLoad();
check("v1.13.1/2 base record (old door layout) is left alone", nearbyDoorBuilds({ location: { x: 0, y: 70, z: 0 }, dimension: globalThis.__dim }).length === 0);
console.log(bad ? `DOOR FAIL ${bad}` : "DOOR PASS (mountain base door + aircraft lift, 4 bunker doors; 4 rotations each; legacy records)");
