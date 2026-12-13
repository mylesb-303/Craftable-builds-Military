import { world, system, BlockPermutation } from "@minecraft/server";
import { toWorldLocation } from "./placement.js";
import { BLAST_DOOR, DOOR_SPAN, doorCell, MOUNTAIN_SIZES } from "./structures/mountain_base.js";

// ---------------------------------------------------------------------------
// Redstone-controlled sliding blast doors (v1.13).
// Each Mountain Fighter Hangar registers its door here. The door opens while
// ANY of its control lamps is powered by redstone (the levers built on top of
// them, or anything the player wires to the lamps: buttons with repeaters,
// pressure plates, daylight sensors, observers...). The two leaves slide
// sideways into pockets in the rock, one block every STEP_TICKS, and stop
// closing if a player, mob or vehicle is in the doorway.
// Script-moved rather than piston-driven: a 27×10 two-leaf door is far past
// what pistons can move reliably on Bedrock (12-block push limit, and pistons
// behave differently across devices and on Realms).
// Records persist in a world dynamic property and remove themselves once the
// hangar's control lamps are all gone (undone or demolished).
// ---------------------------------------------------------------------------

const PROP = "cavira:blast_doors";
const MAX = 16;
const STEP_TICKS = 3;
const SIZE = MOUNTAIN_SIZES.mountain_fighter_hangar;
const LAMP = /redstone_lamp$/;
const FREE = /(:air$|light_block)/;

let records = [];
const perms = new Map();
const perm = (id) => {
  let p = perms.get(id);
  if (!p) { p = BlockPermutation.resolve(id === "air" ? "minecraft:air" : id); perms.set(id, p); }
  return p;
};

function load() {
  try {
    records = JSON.parse(String(world.getDynamicProperty(PROP) ?? "[]"));
  } catch {
    records = [];
  }
  for (const r of records) { r.k = Math.max(0, Math.min(BLAST_DOOR.steps, r.k | 0)); r.wait = 0; }
}

function save() {
  try {
    world.setDynamicProperty(PROP, JSON.stringify(records.map(({ dim, origin, rotation, k }) => ({ dim, origin, rotation, k }))));
  } catch {
    // dynamic property too large or unavailable: the door still works this session
  }
}

const W = (r, x, y, z) => toWorldLocation(r.origin, { x, y, z }, SIZE, r.rotation);

/** Registers a newly built hangar door (shut). */
export function registerBlastDoor(structureId, dimension, origin, rotation) {
  if (structureId !== "mountain_fighter_hangar") return;
  records = records.filter((r) => !(r.dim === dimension.id && r.origin.x === origin.x && r.origin.y === origin.y && r.origin.z === origin.z));
  records.push({ dim: dimension.id, origin, rotation, k: 0, wait: 0 });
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

/** True if a player, mob or vehicle stands in the closing doorway. */
function blocked(dimension, r) {
  const a = W(r, BLAST_DOOR.west.x1, BLAST_DOOR.y1, BLAST_DOOR.z[0]);
  const b = W(r, BLAST_DOOR.east.x2, BLAST_DOOR.y2, BLAST_DOOR.z[1]);
  const min = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), z: Math.min(a.z, b.z) };
  const volume = { x: Math.abs(a.x - b.x) + 1, y: Math.abs(a.y - b.y) + 1, z: Math.abs(a.z - b.z) + 1 };
  try {
    return dimension.getEntities({ location: min, volume }).some((e) => e.typeId !== "minecraft:item" && e.typeId !== "minecraft:xp_orb");
  } catch {
    return false;
  }
}

/** Moves the door from step `from` to `to` (adjacent), writing only cells that change. */
function move(dimension, r, from, to) {
  for (let li = 0; li < 2; li++) for (let y = BLAST_DOOR.y1; y <= BLAST_DOOR.y2; y++) for (let x = DOOR_SPAN[0]; x <= DOOR_SPAN[1]; x++) {
    const want = doorCell(x, y, li, to);
    if (want === doorCell(x, y, li, from)) continue;
    const loc = W(r, x, y, BLAST_DOOR.z[li]);
    try {
      const b = dimension.getBlock(loc);
      if (!b) return false;
      const now = b.typeId;
      if (now === want || (want === "air" && FREE.test(now))) continue; // already right
      const prev = doorCell(x, y, li, from);
      if (!(FREE.test(now) || now === prev)) continue; // never overwrite something a player put there
      b.setPermutation(perm(want));
    } catch {
      return false;
    }
  }
  return true;
}

function sound(dimension, r, id) {
  try {
    dimension.playSound(id, W(r, (BLAST_DOOR.west.x1 + BLAST_DOOR.east.x2) >> 1, BLAST_DOOR.y1 + 2, BLAST_DOOR.z[0]), { volume: 1.5, pitch: 0.6 });
  } catch {
    // sound is cosmetic
  }
}

function step() {
  if (!records.length) return;
  let dirty = false;
  for (const r of records) {
    if (r.wait > 0) { r.wait--; continue; }
    let dimension;
    try { dimension = world.getDimension(r.dim); } catch { continue; }
    const states = BLAST_DOOR.sensors.map((s) => sensor(dimension, W(r, s.x, s.y, s.z)));
    if (states.every((s) => s === "unloaded")) continue;
    if (states.every((s) => s === "gone")) { r.dead = true; dirty = true; continue; }
    const target = states.includes("on") ? BLAST_DOOR.steps : 0;
    if (target === r.k) { r.wait = 3; continue; } // idle: poll the lamps every 4 ticks
    const next = r.k + (target > r.k ? 1 : -1);
    if (next < r.k && blocked(dimension, r)) { r.wait = 10; continue; }
    if (!move(dimension, r, r.k, next)) continue; // part of the door is unloaded: try again later
    if (r.k === 0 || r.k === BLAST_DOOR.steps) sound(dimension, r, next > r.k ? "tile.piston.out" : "tile.piston.in");
    r.k = next;
    r.wait = STEP_TICKS - 1;
    if (r.k === 0 || r.k === BLAST_DOOR.steps) dirty = true;
  }
  if (dirty) {
    records = records.filter((r) => !r.dead);
    save();
  }
}

export function installBlastDoors() {
  world.afterEvents.worldLoad.subscribe(() => {
    load();
    system.runInterval(step, 1);
  });
}
