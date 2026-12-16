import { world, system, BlockPermutation } from "@minecraft/server";
import { toWorldLocation } from "./placement.js";
import { doorCell, doorSpan, doorSteps, doorBox, doorRows, platformBlock, platformRing, platformStops } from "./door_geometry.js";
import { BLAST_DOOR, MOUNTAIN_SIZES } from "./structures/mountain_base.js";
import { BASE_DOORS, BASE_SIZES } from "./structures/mountain_fighter_base.js";
import { BUNKER_DOORS, BUNKER_SIZES } from "./structures/bunkers_v2.js";

// ---------------------------------------------------------------------------
// Sliding blast doors (v1.13.1).
// A door is open while ANY of these is true:
//   * one of its control lamps is powered by redstone (the levers built on top
//     of them, or anything wired to the lamps: plates, observers, latches...)
//   * it was opened from the tablet (Base Blast Doors → Open)
//   * a "launch cycle" is running: the door opens, waits for an aircraft or
//     player to pass through, and closes again 3 s after the doorway is clear
//     (or after 60 s if nothing comes through)
// Leaves slide sideways into pockets in the rock, one block every STEP_TICKS,
// and never close on anything standing in the doorway or overwrite player
// blocks. Lift doors sink into a pit under the floor instead of sliding
// sideways. Script-moved: doors this size are far beyond what pistons can move
// reliably on Bedrock. Records persist in a world dynamic property and drop
// out once all of a build's control lamps are gone (undone or demolished).
// ---------------------------------------------------------------------------

const PROP = "cavira:blast_doors";
const MAX = 16;
const STEP_TICKS = 3;
const CYCLE_MAX = 1200;   // a launch cycle gives up after 60 s with nothing passing
const CLEAR_TICKS = 60;   // ...and closes 3 s after the aircraft has passed
const LAMP = /redstone_lamp$/;
const FREE = /(:air$|light_block)/;

/** Door types: structure id -> { size, doors }. */
const TYPES = {
  mountain_fighter_hangar: { size: MOUNTAIN_SIZES.mountain_fighter_hangar, doors: [BLAST_DOOR] },
  ...Object.fromEntries(Object.keys(BASE_DOORS).map((id) => [id, { size: BASE_SIZES[id], doors: BASE_DOORS[id] }])),
  ...Object.fromEntries(Object.keys(BUNKER_DOORS).map((id) => [id, { size: BUNKER_SIZES[id], doors: BUNKER_DOORS[id] }]))
};
const NAMES = { mountain_fighter_hangar: "Mountain Hangar", mountain_fighter_base: "Mountain Fighter Base", mountain_fighter_base_long: "Mountain Fighter Base (Long)", bunker_fire_team: "Fire Team Bunker", bunker_platoon: "Platoon Bunker", bunker_garrison: "Garrison Bunker", bunker_command: "Command Centre Bunker" };

let records = [];
const perms = new Map();
const perm = (id) => {
  let p = perms.get(id);
  if (!p) { p = BlockPermutation.resolve(id === "air" ? "minecraft:air" : id); perms.set(id, p); }
  return p;
};

const GEOMETRY = { mountain_fighter_base: 5, mountain_fighter_base_long: 5 }; // bump when a build's door layout changes

function normalise(r) {
  r.type ??= "mountain_fighter_hangar"; // v1.13.0 records
  const T = TYPES[r.type];
  if (!T) return false;
  if ((GEOMETRY[r.type] ?? 1) !== (r.v ?? 1)) return false; // built with an older door layout: leave it alone
  r.v = GEOMETRY[r.type] ?? 1;
  const old = r.doors ?? [{ k: r.k ?? 0 }];
  r.doors = T.doors.map((d, i) => {
    const steps = doorSteps(d);
    const s = { k: Math.max(0, Math.min(steps, old[i]?.k | 0)), manual: !!old[i]?.manual, cycle: 0, seen: false, clear: 0, wait: 0 };
    if (d.kind === "platform") { // lift target: a stop's step (older saves only had up/down)
      const t = Number.isFinite(old[i]?.t) ? old[i].t : s.manual ? steps : 0;
      s.t = platformStops(d).some((st) => st.k === t) ? t : 0;
    }
    return s;
  });
  delete r.k;
  return true;
}

function load() {
  try {
    records = JSON.parse(String(world.getDynamicProperty(PROP) ?? "[]"));
  } catch {
    records = [];
  }
  records = records.filter(normalise);
}

function save() {
  try {
    world.setDynamicProperty(PROP, JSON.stringify(records.map(({ type, v, dim, origin, rotation, doors }) => ({
      type, v, dim, origin, rotation, doors: doors.map(({ k, manual, t }) => (t === undefined ? { k, manual } : { k, manual, t }))
    }))));
  } catch {
    // too large or unavailable: doors still work this session
  }
}

const W = (r, x, y, z) => toWorldLocation(r.origin, { x, y, z }, TYPES[r.type].size, r.rotation);

/** Registers a newly built door-carrying build (doors start shut). */
export function registerBlastDoor(structureId, dimension, origin, rotation) {
  if (!TYPES[structureId]) return;
  records = records.filter((r) => !(r.dim === dimension.id && r.origin.x === origin.x && r.origin.y === origin.y && r.origin.z === origin.z));
  const r = { type: structureId, dim: dimension.id, origin, rotation, v: GEOMETRY[structureId] ?? 1 };
  normalise(r);
  records.push(r);
  while (records.length > MAX) records.shift();
  save();
}

/** "on" | "off" | "gone" | "unloaded" for one control lamp. */
function sensor(dimension, loc) {
  try {
    const b = dimension.getBlock(loc);
    if (!b) return "unloaded";
    if (!LAMP.test(b.typeId)) return "gone";
    if (b.typeId === "minecraft:lit_redstone_lamp") return "on";
    let p;
    try { p = b.getRedstonePower(); } catch { p = undefined; }
    return p && p > 0 ? "on" : "off";
  } catch {
    return "unloaded";
  }
}

/** Entities (not items/xp) in the local box x1..x2, y1..y2, z1..z2. */
function entitiesIn(dimension, r, x1, y1, z1, x2, y2, z2) {
  const a = W(r, x1, y1, z1), b = W(r, x2, y2, z2);
  const min = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), z: Math.min(a.z, b.z) };
  const volume = { x: Math.abs(a.x - b.x) + 1, y: Math.abs(a.y - b.y) + 1, z: Math.abs(a.z - b.z) + 1 };
  try {
    return dimension.getEntities({ location: min, volume }).filter((e) => e.typeId !== "minecraft:item" && e.typeId !== "minecraft:xp_orb").length;
  } catch {
    return 0;
  }
}

/** Moves door `d` from step `from` to the adjacent step `to`, writing only changed cells. */
function move(dimension, r, d, from, to) {
  const [a, b] = doorSpan(d);
  const [ya, yb] = doorRows(d);
  for (let li = 0; li < 2; li++) for (let y = ya; y <= yb; y++) for (let x = a; x <= b; x++) {
    const want = doorCell(d, x, y, li, to);
    const prev = doorCell(d, x, y, li, from);
    if (want === prev) continue;
    try {
      const blk = dimension.getBlock(W(r, x, y, d.z[li]));
      if (!blk) return false;
      const now = blk.typeId;
      if (now === want || (want === "air" && FREE.test(now))) continue;
      if (!(FREE.test(now) || now === prev)) continue; // never overwrite something a player put there
      blk.setPermutation(perm(want));
    } catch {
      return false;
    }
  }
  return true;
}

/** True for an entity that is riding something (it moves with its vehicle). */
function riding(e) {
  try { return !!e.getComponent("minecraft:riding"); } catch { return false; }
}

/**
 * Moves a lift platform one row (from step `from` to `to`), carrying everything
 * standing on it (aircraft, vehicles, players, mobs) — the Navy carrier lift's
 * approach: teleport each passenger by the same step, skipping riders, which
 * travel with their vehicle.
 */
function movePlatform(dimension, r, d, from, to) {
  const yOld = d.yTop - from, yNew = d.yTop - to, dy = yNew - yOld;
  const a = W(r, d.x1, yOld + 1, d.z1), b = W(r, d.x2, yOld + 1, d.z2);
  let riders = [];
  try {
    riders = dimension.getEntities({ location: { x: Math.min(a.x, b.x), y: a.y, z: Math.min(a.z, b.z) }, volume: { x: Math.abs(a.x - b.x) + 1, y: 16, z: Math.abs(a.z - b.z) + 1 } })
      .filter((e) => !riding(e));
  } catch {
    riders = [];
  }
  const carry = () => {
    for (const e of riders) {
      try {
        const l = e.location;
        e.teleport({ x: l.x, y: l.y + dy, z: l.z }, { checkForBlocks: false, keepVelocity: false });
      } catch {
        // gone or unloaded
      }
    }
  };
  const put = (x, y, z, id) => {
    try {
      const blk = dimension.getBlock(W(r, x, y, z));
      if (!blk) return false;
      const now = blk.typeId;
      if (now === id) return true;
      const ours = FREE.test(now) || now === "minecraft:iron_bars" || now === platformBlock(d, x, z);
      if (ours) blk.setPermutation(perm(id));
      return true;
    } catch {
      return false;
    }
  };
  if (dy > 0) carry(); // going up: lift passengers first, then the floor under them
  for (let x = d.x1; x <= d.x2; x++) for (let z = d.z1; z <= d.z2; z++) {
    if (!put(x, yNew, z, platformBlock(d, x, z))) return false;
    put(x, yOld, z, "air");
  }
  if (dy < 0) carry();
  // guard rails: down round the shaft at the level the platform reaches, up at the level it leaves
  for (const st of platformStops(d)) {
    if (from !== st.k && to !== st.k) continue;
    for (const [x, z] of platformRing(d)) put(x, st.y + 1, z, to === st.k ? "air" : "minecraft:iron_bars");
  }
  return true;
}

function sound(dimension, r, d, id) {
  try {
    const bx = doorBox(d);
    const zc = d.kind === "platform" ? (d.z1 + d.z2) >> 1 : d.z[0];
    dimension.playSound(id, W(r, (bx.x1 + bx.x2) >> 1, bx.y1 + 3, zc), { volume: 2, pitch: 0.6 });
  } catch {
    // cosmetic
  }
}

function stepDoor(dimension, r, d, s) {
  const states = d.sensors.map((p) => sensor(dimension, W(r, p.x, p.y, p.z)));
  if (states.every((x) => x === "unloaded")) return "unloaded";
  if (states.every((x) => x === "gone")) return "gone";
  if (d.kind === "platform") {
    // buttons: a press (lamp lights) calls the lift to that button's level; a button
    // with no level of its own sends it to the top, or to the bottom when it is already up
    const stops = platformStops(d), steps = doorSteps(d);
    const on = states.map((x) => x === "on");
    if (s.lastOn) d.sensors.forEach((p, i) => {
      if (!on[i] || s.lastOn[i]) return;
      s.t = Number.isInteger(p.stop) && stops[p.stop] ? stops[p.stop].k : s.t === 0 ? steps : 0;
    });
    s.lastOn = on;
    s.manual = s.t !== 0;
    if (s.t === s.k) return "idle";
    const next = s.k + (s.t > s.k ? 1 : -1);
    const atStop = (k) => stops.some((st) => st.k === k);
    if (!movePlatform(dimension, r, d, s.k, next)) return "moving";
    if (atStop(s.k)) sound(dimension, r, d, "random.anvil_land");
    s.k = next;
    s.wait = 3;
    if (s.k === s.t) { sound(dimension, r, d, "random.anvil_land"); return "settled"; }
    return "moving";
  }
  // launch cycle: wait for something to pass through, then close once the doorway is clear
  if (s.cycle > 0) {
    const bx = doorBox(d);
    const busy = entitiesIn(dimension, r, bx.x1, bx.y1, d.zone[0], bx.x2, bx.y2, d.zone[1]);
    if (busy) { s.seen = true; s.clear = 0; s.cycle = Math.max(s.cycle, CLEAR_TICKS * 2); }
    else if (s.seen && (s.clear += 4) >= CLEAR_TICKS) s.cycle = 0;
    if (s.cycle > 0) s.cycle = Math.max(0, s.cycle - 4);
  }
  const steps = doorSteps(d);
  const target = states.includes("on") || s.manual || s.cycle > 0 ? steps : 0;
  if (target === s.k) return "idle";
  const next = s.k + (target > s.k ? 1 : -1);
  const box = doorBox(d);
  if (next < s.k && entitiesIn(dimension, r, box.x1, box.y1, d.z[0], box.x2, box.y2, d.z[1])) { s.wait = 10; return "moving"; }
  if (!move(dimension, r, d, s.k, next)) return "moving"; // part unloaded: retry later
  if (s.k === 0 || s.k === steps) sound(dimension, r, d, next > s.k ? "tile.piston.out" : "tile.piston.in");
  s.k = next;
  s.wait = STEP_TICKS - 1;
  return s.k === 0 || s.k === steps ? "settled" : "moving";
}

function step() {
  if (!records.length) return;
  let dirty = false;
  for (const r of records) {
    let dimension;
    try { dimension = world.getDimension(r.dim); } catch { continue; }
    let gone = 0;
    TYPES[r.type].doors.forEach((d, i) => {
      const s = r.doors[i];
      if (s.wait > 0) { s.wait--; return; }
      const res = stepDoor(dimension, r, d, s);
      if (res === "gone") gone++;
      if (res === "settled") dirty = true;
      if (res === "idle" || res === "unloaded") s.wait = 3; // idle doors poll every 4 ticks
    });
    if (gone === r.doors.length) { r.dead = true; dirty = true; }
  }
  if (dirty) {
    records = records.filter((r) => !r.dead);
    save();
  }
}

// ---- tablet control -------------------------------------------------------

/** Door builds in the player's dimension within `range` blocks, nearest first. */
export function nearbyDoorBuilds(player, range = 512) {
  const p = player.location;
  const dim = player.dimension.id;
  return records
    .filter((r) => r.dim === dim)
    .map((r) => ({ r, dist: Math.hypot(r.origin.x - p.x, r.origin.z - p.z) }))
    .filter((e) => e.dist <= range)
    .sort((a, b) => a.dist - b.dist)
    .map(({ r, dist }) => ({
      record: r,
      name: NAMES[r.type] ?? r.type,
      dist: Math.round(dist),
      doors: TYPES[r.type].doors.map((d, i) => {
        const s = r.doors[i], steps = doorSteps(d);
        if (d.kind === "platform") {
          const stops = platformStops(d);
          const at = stops.find((st) => st.k === s.k);
          return { name: d.name, lift: true, stops: stops.map((st) => st.name), at: at ? stops.indexOf(at) : -1, state: at && s.k === s.t ? `at ${at.name}` : "moving", manual: s.manual, cycle: false };
        }
        return { name: d.name, lift: false, state: s.k === 0 ? "shut" : s.k === steps ? "open" : "moving", manual: s.manual, cycle: s.cycle > 0 };
      })
    }));
}

/**
 * cmd: "open" | "close" | "cycle" for doors; lifts take "stop:<i>" (or "open" =
 * bottom stop, "close" = top stop). Returns a short message for the player.
 */
export function commandDoor(record, doorIndex, cmd) {
  const s = record.doors?.[doorIndex];
  const d = TYPES[record.type]?.doors[doorIndex];
  if (!s || !d || !records.includes(record)) return "§cThat door no longer exists.";
  if (d.kind === "platform") {
    const stops = platformStops(d);
    const i = cmd === "open" ? stops.length - 1 : cmd === "close" ? 0 : Number(String(cmd).split(":")[1]);
    const st = stops[i];
    if (!st) return "§cUnknown lift stop.";
    s.t = st.k; s.manual = st.k !== 0; s.wait = 0;
    save();
    return s.k === st.k ? `§7${d.name} is already at the ${st.name}.` : `§a${d.name} moving to the ${st.name}.`;
  }
  if (cmd === "open") { s.manual = true; s.cycle = 0; }
  else if (cmd === "close") { s.manual = false; s.cycle = 0; }
  else if (cmd === "cycle") { s.manual = false; s.cycle = CYCLE_MAX; s.seen = false; s.clear = 0; }
  s.wait = 0;
  save();
  let lit = false;
  try {
    const dimension = world.getDimension(record.dim);
    lit = d.sensors.some((p) => sensor(dimension, W(record, p.x, p.y, p.z)) === "on");
  } catch {
    // unloaded
  }
  if (cmd === "close" && lit) return `§e${d.name}: a lever or redstone signal is holding it open — switch it off to close.`;
  if (cmd === "cycle") return `§a${d.name} opening.§7 It closes 3 s after you pass through (or after 60 s).`;
  return cmd === "open" ? `§a${d.name} opening.` : `§7${d.name} closing.`;
}

export function installBlastDoors() {
  world.afterEvents.worldLoad.subscribe(() => {
    load();
    system.runInterval(step, 1);
  });
}
