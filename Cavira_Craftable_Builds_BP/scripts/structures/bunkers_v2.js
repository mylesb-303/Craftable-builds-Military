import { kit } from "../kit.js";
import { furnishRoom } from "../interiors.js";
import { buildDoorShut } from "../door_geometry.js";
import { carve } from "../cavern.js";

// ---------------------------------------------------------------------------
// Deep bunkers (v1.14) — redesigned from scratch.
// Each bunker is a small camouflaged concrete blockhouse at ground level (earth-
// covered roof and sides, iron-barred firing slits, a blast door that rises out
// of the ground) over a 2-wide switchback stairwell that goes 56 blocks straight
// down to the bunker proper. The two biggest have a second level 16 further
// down and an escape ladder shaft to a hatch in the ground behind the blockhouse.
//
//   bunker_fire_team   fire-team shelter: bunks, generator room, common room
//   bunker_platoon     platoon bunker: bunk room, mess, armoury, comms
//   bunker_garrison    two levels: armoury + mess, then barracks, medical,
//                      generator, stores; escape shaft
//   bunker_command     two levels: decontamination + guard/armoury, then a
//                      map room (item-frame map table), operations room,
//                      commander's office, comms, bunks, generator; escape shaft
//
// Excavation mode: only the rooms, stairwells and their 2-block lining are dug.
// ---------------------------------------------------------------------------

const STAIR_ID = "minecraft:polished_deepslate_stairs";
const FLIGHT = 8;     // steps per flight; landings are 2 rows
const DROP = 7 * FLIGHT; // 56 blocks from the blockhouse floor to the first bunker level

const SPECS = {
  bunker_fire_team: { W: 23, D: 36, cx: 11, walk: DROP + 6, levels: 1 },
  bunker_platoon: { W: 33, D: 46, cx: 16, walk: DROP + 6, levels: 1 },
  bunker_garrison: { W: 37, D: 50, cx: 18, walk: DROP + 22, levels: 2 },
  bunker_command: { W: 49, D: 58, cx: 24, walk: DROP + 22, levels: 2 }
};

export const BUNKER_SIZES = Object.fromEntries(Object.entries(SPECS).map(([id, s]) => [id, { x: s.W, y: s.walk + 7, z: s.D }]));
export const BUNKER_FOUNDATION = Object.fromEntries(Object.entries(SPECS).map(([id, s]) => [id, s.walk]));

/** The entrance blast door: 4 wide × 4 tall, rises out of a pit in the floor. */
function entranceDoor(s, consoles) {
  const { cx, D, walk } = s;
  return {
    kind: "lift", name: "Bunker blast door", camo: false, z: [D - 3, D - 2], x1: cx - 2, x2: cx + 1, y0: walk, cols: [4, 4, 4, 4],
    sensors: [
      { x: cx - 4, y: walk - 1, z: D - 1 },   // outside, beside the door
      { x: cx - 4, y: walk - 1, z: D - 5 },   // inside the blockhouse
      ...consoles                              // down in the bunker
    ],
    zone: [D - 8, D - 1]
  };
}

/** Per-bunker deep layout: rooms (furnished), halls, extra stairwells, consoles, escape shaft. */
function layout(id) {
  const s = SPECS[id];
  const L1 = s.walk - DROP, L2 = L1 - 2 * FLIGHT;
  const room = (x1, x2, z1, z2, floor, type, door, doorU, h = 5) => ({ x1, x2, z1, z2, floor, rows: h, type, door, doorU });
  const hall = (x1, x2, z1, z2, floor, rows = 4) => ({ x1, x2, z1, z2, floor, rows });
  switch (id) {
    case "bunker_fire_team": return {
      L1, rooms: [
        room(3, 10, 4, 15, L1, "bunks", "south", 3),
        room(12, 19, 4, 15, L1, "generator", "south", 3)
      ],
      halls: [hall(3, 19, 17, 19, L1), hall(6, 7, 16, 16, L1, 3), hall(15, 16, 16, 16, L1, 3)],
      consoles: [{ x: 4, y: L1 - 1, z: 18 }], stairs: [], escape: null
    };
    case "bunker_platoon": return {
      L1, rooms: [
        room(2, 11, 3, 13, L1, "bunks", "east", 5),
        room(2, 11, 16, 27, L1, "mess", "east", 6),
        room(21, 30, 3, 13, L1, "armoury", "west", 4),
        room(21, 30, 16, 27, L1, "comms", "west", 4)
      ],
      halls: [hall(14, 18, 3, 29, L1), hall(12, 13, 7, 8, L1, 3), hall(12, 13, 20, 21, L1, 3), hall(19, 20, 7, 8, L1, 3), hall(19, 20, 20, 21, L1, 3)],
      consoles: [{ x: 14, y: L1 - 1, z: 27 }], stairs: [], escape: null
    };
    case "bunker_garrison": return {
      L1, L2, rooms: [
        room(4, 13, 20, 31, L1, "armoury", "east", 5),
        room(23, 32, 20, 31, L1, "mess", "west", 5),
        room(3, 13, 18, 30, L2, "barracks", "east", 5),
        room(3, 13, 33, 44, L2, "medical", "east", 6),
        room(23, 33, 18, 30, L2, "generator", "west", 7),
        room(23, 33, 33, 44, L2, "storage", "west", 8)
      ],
      halls: [
        hall(16, 20, 18, 33, L1), hall(14, 15, 25, 26, L1, 3), hall(21, 22, 25, 26, L1, 3),
        // level 2 corridor starts at the foot of the stairs (nothing runs under the flights)
        hall(16, 20, 18, 45, L2), hall(14, 15, 24, 25, L2, 3), hall(14, 15, 37, 38, L2, 3), hall(21, 22, 25, 26, L2, 3), hall(21, 22, 41, 42, L2, 3),
        hall(21, 23, 17, 18, L2)               // escape-shaft alcove
      ],
      consoles: [{ x: 16, y: L2 - 1, z: 30 }],
      stairs: [{ x0: s.cx - 2, nearZ: 17, top: L1, flights: 2 }],
      escape: { x: 23, z: 17, from: L2 }
    };
    case "bunker_command": return {
      L1, L2, rooms: [
        room(10, 19, 30, 39, L1, "decon", "east", 4),
        room(29, 38, 30, 39, L1, "armoury", "west", 4),
        room(12, 20, 28, 36, L2, "office", "east", 4),
        room(12, 20, 38, 46, L2, "comms", "east", 4),
        room(28, 36, 28, 36, L2, "bunks", "west", 3),
        room(28, 36, 38, 46, L2, "generator", "west", 3)
      ],
      halls: [
        hall(22, 26, 28, 41, L1), hall(20, 21, 34, 35, L1, 3), hall(27, 28, 34, 35, L1, 3),
        // level 2: south corridor from the foot of the stairs, north corridor between the map and
        // operations rooms, joined by a passage that skirts the stairwell (nothing runs under the flights)
        hall(22, 26, 28, 46, L2), hall(20, 28, 3, 14, L2), hall(20, 21, 15, 27, L2),
        hall(3, 19, 3, 24, L2, 7),            // map room
        hall(29, 45, 3, 24, L2, 6),           // operations room
        hall(21, 21, 31, 32, L2, 3), hall(21, 21, 41, 42, L2, 3), hall(27, 27, 31, 32, L2, 3), hall(27, 27, 41, 42, L2, 3)
      ],
      consoles: [{ x: 32, y: L2, z: 20 }],
      stairs: [{ x0: s.cx - 2, nearZ: 27, top: L1, flights: 2 }],
      escape: { x: s.cx, z: 3, from: L2 }
    };
  }
  return null;
}

/** Layers for a 5-wide switchback stairwell (flights x0..x0+1 and x0+3..x0+4, landings across). */
function stairwell({ x0, nearZ, top, flights }, layers, meta) {
  const nearL = [nearZ - 1, nearZ], farL = [nearZ - 11, nearZ - 10];
  layers.push({ x1: x0, x2: x0 + 4, z1: nearL[0], z2: nearL[1], floor: top, rows: () => 4 }); meta.push({ kind: "landing" });
  for (let k = 0; k < flights; k++) {
    const t = top - k * FLIGHT;
    if (k % 2 === 0) { // side A: descends north
      layers.push({ x1: x0, x2: x0 + 1, z1: nearZ - 9, z2: nearZ - 2, floor: (x, z) => t - (nearZ - 1 - z), rows: () => 4 }); meta.push({ kind: "flight", face: "south" });
      layers.push({ x1: x0, x2: x0 + 4, z1: farL[0], z2: farL[1], floor: t - FLIGHT, rows: () => 4 }); meta.push({ kind: "landing" });
    } else {           // side B: descends south
      layers.push({ x1: x0 + 3, x2: x0 + 4, z1: nearZ - 9, z2: nearZ - 2, floor: (x, z) => t - (z - (nearZ - 10)), rows: () => 4 }); meta.push({ kind: "flight", face: "north" });
      layers.push({ x1: x0, x2: x0 + 4, z1: nearL[0], z2: nearL[1], floor: t - FLIGHT, rows: () => 4 }); meta.push({ kind: "landing" });
    }
  }
}

export function buildBunker(id, dimension, origin, rotation, variantId, options = {}) {
  const s = SPECS[id];
  const size = BUNKER_SIZES[id];
  const c = kit(dimension, origin, rotation, size, variantId);
  const B = c.B;
  const { cx, D, walk } = s;
  const lay = layout(id);
  const door = entranceDoor(s, lay.consoles);
  const layers = [], meta = [];
  const add = (l, m) => { layers.push(l); meta.push(m); };

  // blockhouse, door slot and pit
  add({ x1: cx - 5, x2: cx + 5, z1: D - 12, z2: D - 4, floor: walk, rows: () => 4 }, { kind: "entrance" });
  add({ x1: door.x1, x2: door.x2, z1: D - 3, z2: D - 2, floor: walk, rows: () => 4 }, { kind: "slot" });
  add({ x1: door.x1, x2: door.x2, z1: D - 3, z2: D - 2, floor: walk - 4, rows: () => 4 }, { kind: "pit" });
  // the main stairwell (7 flights, 56 down) then any lower stairwell
  stairwell({ x0: cx - 2, nearZ: D - 5, top: walk, flights: 7 }, layers, meta);
  for (const st of lay.stairs) stairwell(st, layers, meta);
  for (const r of lay.rooms) add({ ...r, rows: () => r.rows }, { kind: "room" });
  for (const h of lay.halls) add({ ...h, rows: () => h.rows }, { kind: "room" });
  if (lay.escape) add({ x1: lay.escape.x, x2: lay.escape.x, z1: lay.escape.z, z2: lay.escape.z, floor: lay.escape.from, rows: () => walk - lay.escape.from }, { kind: "escape" });

  const earth = ["minecraft:grass_block", "minecraft:coarse_dirt", "minecraft:moss_block", "minecraft:grass_block", "minecraft:dirt"].map((i) => c.P(i));
  const earthAt = (x, y, z) => earth[(((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0) % earth.length];
  const face = c.P("minecraft:polished_andesite"), deep = c.P("minecraft:deepslate"), bars = c.P("minecraft:iron_bars");
  const obsidian = c.P("minecraft:obsidian");
  const stairs = { south: c.stairs(STAIR_ID, "south"), north: c.stairs(STAIR_ID, "north") };
  const slit = (x, y, z) => y === walk + 1 && (
    ((x <= cx - 6 || x >= cx + 6) && z >= D - 11 && z <= D - 5 && (z - D) % 3 === 0) ||
    ((z === D - 3 || z === D - 2) && (x === cx - 4 || x === cx + 3)));

  carve(c, {
    W: s.W, D, H: size.y, zRange: options.zRange, layers, shell: 3,
    material: (x, y, z, kind, li) => {
      const m = meta[li];
      if (m.kind === "slot" && z > D - 2) return null;           // the door face is open to the outside
      if (m.kind === "escape" && y >= walk - 2) return null;      // leave the ground round the hatch alone
      if (kind === "floor") {
        if (m.kind === "flight") return stairs[m.face];
        if (m.kind === "entrance" || m.kind === "slot") return face;
        return y >= walk - 2 ? face : B.smooth;
      }
      if (y >= walk) {                                            // the blockhouse above ground
        if (slit(x, y, z)) return bars;
        if (kind === "inner") return c.P("minecraft:gray_concrete");
        if (kind === "outer") return z >= D - 1 ? face : obsidian;  // obsidian core of the 3-block shell (concrete on the front face)
        return z >= D - 3 ? face : earthAt(x, y, z);              // earth-covered, concrete front
      }
      if (kind === "inner") return y >= walk - 1 ? c.P("minecraft:gray_concrete") : B.lightGrey;
      if (kind === "outer") return obsidian;                      // every wall, floor and roof: concrete | obsidian | rock
      return m.kind === "pit" || m.kind === "slot" ? B.concrete : deep;
    }
  });

  // door, controls, hatch
  buildDoorShut(c, door);
  const lever = c.P("minecraft:lever", { lever_direction: "up_north_south", open_bit: false }, "minecraft:lever");
  for (const p of door.sensors) { c.set(p.x, p.y, p.z, B.lamp); c.set(p.x, p.y + 1, p.z, lever); }
  for (const x of [door.x1 - 1, door.x2 + 1]) c.set(x, walk + 4, D - 2, c.P("minecraft:redstone_block"));
  if (lay.escape) {
    const e = lay.escape;
    for (let y = e.from; y < walk - 1; y++) c.set(e.x, y, e.z, c.ladder("south"));
    c.set(e.x, walk - 1, e.z, c.P("minecraft:spruce_trapdoor", { open_bit: false, upside_down_bit: true, direction: 0 }, "minecraft:spruce_trapdoor"));
  }

  // furnishing
  for (const r of lay.rooms) {
    furnishRoom(c, { x1: r.x1, z1: r.z1, x2: r.x2, z2: r.z2, walk: r.floor, h: r.rows, type: r.type, door: r.door, doorU: r.doorU });
  }
  // blockhouse: guard post with weapons racks along the side walls
  for (const z of [D - 11, D - 10]) { c.set(cx - 5, walk, z, c.barrel("east")); c.set(cx + 5, walk, z, c.barrel("west")); }
  for (const z of [D - 9, D - 6]) c.set(cx + 5, walk + 3, z, B.sea);
  if (id === "bunker_command") {
    const L2 = lay.L2;
    // map room: item-frame map table with a 2-wide walkway, screen wall, consoles
    for (let x = 6; x <= 16; x++) for (let z = 6; z <= 21; z++) {
      const rim = x === 6 || x === 16 || z === 6 || z === 21;
      c.set(x, L2, z, rim ? B.blackstone : c.P("minecraft:polished_deepslate"));
      if (!rim) c.set(x, L2 + 1, z, c.itemFrame("up"));
    }
    for (let z = 4; z <= 23; z++) for (let y = L2 + 1; y <= L2 + 4; y++) c.set(2, y, z, (y + z) % 3 ? B.cyanGlass : B.sea);
    for (let x = 4; x <= 18; x += 4) for (const z of [8, 18]) c.set(x, L2 + 7, z, B.sea);
    // operations room: consoles facing a screen wall
    for (let x = 29; x <= 45; x++) for (let y = L2 + 1; y <= L2 + 3; y++) c.set(x, y, 2, (x + y) % 3 ? B.cyanGlass : B.sea);
    for (let x = 31; x <= 44; x += 3) { c.set(x, L2, 5, B.blackstone); c.set(x, L2 + 1, 5, B.daylight); c.chair(x, L2, 6, "north"); }
    for (let x = 31; x <= 44; x += 3) { c.set(x, L2, 12, B.blackstone); c.set(x, L2 + 1, 12, B.daylight); c.chair(x, L2, 13, "north"); }
    c.set(32, L2, 21, c.P("minecraft:lime_concrete"));
    for (let x = 31; x <= 44; x += 4) for (const z of [8, 18]) c.set(x, L2 + 6, z, B.sea);
  }
  if (id === "bunker_fire_team") { c.set(18, lay.L1, 18, B.barrel); c.set(19, lay.L1, 18, B.barrel); }
}

export const BUNKER_IDS = Object.keys(SPECS);
/** Door definitions per bunker (for the blast door controller). */
export const BUNKER_DOORS = Object.fromEntries(BUNKER_IDS.map((id) => [id, [entranceDoor(SPECS[id], layout(id).consoles)]]));
