import { kit } from "../kit.js";
import { furnishRoom } from "../interiors.js";

// ---------------------------------------------------------------------------
// Hidden Mountain Fighter Base (v1.13)
//
//   mountain_fighter_hangar      tunnel hangar bored into a mountain: a 27-wide
//                                main tunnel, four side bays (one fighter each),
//                                control room, pilot ready room and armoury, and
//                                a two-leaf sliding blast door at the mouth that
//                                opens while any of its redstone lamps is
//                                powered (see blast_doors.js).
//   hidden_fighter_strip         camouflaged 27-wide fighter strip (48 long) that
//                                snaps to the tunnel mouth and to itself.
//   hidden_fighter_strip_turnpad far-end turnaround pad (jets turn 180° and take
//                                off back the way they came).
//
// The hangar is placed in excavation mode: only the tunnel and its 2-block
// reinforced lining are written, the mountain around it is left untouched, so
// it can be dug into an existing mountain or built in the open and covered.
// ---------------------------------------------------------------------------

const WALK = 2;
const SY = 1;

export const MOUNTAIN_SIZES = {
  mountain_fighter_hangar: { x: 87, y: 18, z: 72 },
  hidden_fighter_strip: { x: 27, y: 6, z: 48 },
  hidden_fighter_strip_turnpad: { x: 47, y: 6, z: 47 }
};

const FAMILY = "fighter_strip";
export const MOUNTAIN_SNAP = {
  mountain_fighter_hangar: { family: FAMILY, in: { x: 43, z: 71, dir: "south" }, out: { x: 43, z: 71, dir: "south" }, labels: { out: "Hidden Strip at the mouth" } },
  hidden_fighter_strip: { family: FAMILY, in: { x: 13, z: 47, dir: "south" }, out: { x: 13, z: 0, dir: "north" } },
  hidden_fighter_strip_turnpad: { family: FAMILY, in: { x: 23, z: 46, dir: "south" } }
};

// ---- hangar geometry (local coordinates, shared with blast_doors.js) -------
const D = MOUNTAIN_SIZES.mountain_fighter_hangar.z;
const TX1 = 30, TX2 = 56, CX = 43;          // main tunnel interior
const TZ1 = 12;                             // main tunnel back wall is at z 10..11
const BAY_Z = [[12, 34], [40, 62]];         // bay spans along the tunnel
const BAY_X = [[2, 29], [57, 84]];          // west / east bays (28 deep)
const BAY_TOP = WALK + 9;
const ROOMS = [                             // rear rooms behind the tunnel
  { x1: 30, x2: 37, door: 33, type: "control" },
  { x1: 40, x2: 47, door: 43, type: "briefing" },
  { x1: 50, x2: 56, door: 52, type: "armoury" }
];
const ROOM_Z1 = 3, ROOM_Z2 = 9, ROOM_TOP = WALK + 4;

export const BLAST_DOOR = {
  z: [D - 4, D - 3],                        // [inner iron face, outer rock-camouflage face]
  y1: WALK, y2: WALK + 9,
  west: { x1: TX1, x2: CX, pocket: [16, TX1 - 1] },      // 14 columns, slides west
  east: { x1: CX + 1, x2: TX2, pocket: [TX2 + 1, 69] },  // 13 columns, slides east
  steps: 14,
  // redstone lamps that open the door while lit (levers sit on top of them)
  sensors: [
    { x: 31, y: WALK - 1, z: D - 2 },      // outside the door, in the floor of the mouth
    { x: 31, y: WALK - 1, z: D - 6 },      // inside the door, in the tunnel floor
    { x: 34, y: WALK, z: 6 }               // control room console
  ]
};

const STRATA = ["minecraft:stone", "minecraft:andesite", "minecraft:stone", "minecraft:tuff", "minecraft:stone", "minecraft:andesite", "minecraft:cobblestone", "minecraft:stone", "minecraft:tuff", "minecraft:andesite"];

/**
 * Block id for a door cell. `leaf` is "west" or "east", `j` the leaf column
 * (0 = west end), `y` the local y, `layer` 0 = inner iron face, 1 = outer rock face.
 * The pattern only changes at the leading and trailing columns so a sliding
 * step rewrites very few blocks.
 */
export function doorLeafBlock(leaf, j, y, layer) {
  const last = leaf === "west" ? BLAST_DOOR.west.x2 - BLAST_DOOR.west.x1 : BLAST_DOOR.east.x2 - BLAST_DOOR.east.x1;
  const leading = leaf === "west" ? j === last : j === 0;
  const trailing = leaf === "west" ? j === 0 : j === last;
  const dy = y - BLAST_DOOR.y1;
  if (layer === 1) return STRATA[dy % STRATA.length];       // looks like the mountain from outside
  if (leading) return dy % 2 ? "minecraft:black_concrete" : "minecraft:yellow_concrete";
  if (trailing || dy === 0 || dy === BLAST_DOOR.y2 - BLAST_DOOR.y1) return "minecraft:polished_blackstone";
  return dy % 3 === 1 ? "minecraft:polished_deepslate" : "minecraft:iron_block";
}

/** Door cell contents for opening step k (0 = shut): block id or "air", for local x in the door/pocket span. */
export function doorCell(x, y, layer, k) {
  const W = BLAST_DOOR.west, E = BLAST_DOOR.east;
  const kw = Math.min(k, W.x2 - W.x1 + 1), ke = Math.min(k, E.x2 - E.x1 + 1);
  const jw = x - W.x1 + kw;
  if (jw >= 0 && jw <= W.x2 - W.x1) return doorLeafBlock("west", jw, y, layer);
  const je = x - E.x1 - ke;
  if (je >= 0 && je <= E.x2 - E.x1) return doorLeafBlock("east", je, y, layer);
  return "air";
}
export const DOOR_SPAN = [BLAST_DOOR.west.pocket[0], BLAST_DOOR.east.pocket[1]];

/** Aircraft clearance boxes (checked empty by the envelope test). */
export const MOUNTAIN_ENVELOPES = {
  mountain_fighter_hangar: [
    { x1: TX1 + 2, x2: TX2 - 2, y1: WALK, y2: WALK + 8, z1: TZ1, z2: D - 7 },
    ...BAY_X.flatMap(([x1, x2]) => BAY_Z.map(([z1, z2]) => ({ x1: x1 + 2, x2: x2, y1: WALK, y2: WALK + 7, z1: z1 + 1, z2: z2 - 1 })))
  ]
};

const ctx = (id, d, o, r, v) => ({ c: kit(d, o, r, MOUNTAIN_SIZES[id], v), size: MOUNTAIN_SIZES[id] });
const hash = (x, z) => ((x * 73856093) ^ (z * 19349663)) >>> 0;

/** Rock-coloured camouflage surface for the strip, mouth and turn pad. */
function camo(c, x, z) {
  const h = hash(x, z) % 23;
  if (h < 9) return c.P("minecraft:gray_concrete");
  if (h < 14) return c.P("minecraft:andesite");
  if (h < 18) return c.P("minecraft:stone");
  if (h < 21) return c.P("minecraft:tuff");
  return c.P("minecraft:polished_andesite");
}

function tunnelTop(x, z) {
  if (z >= D - 9) return WALK + 9; // flat lintel near the door
  const t = (x - CX) / 13.5;
  return WALK + 9 + Math.round(4 * Math.sqrt(Math.max(0, 1 - t * t)));
}

function inside(x, y, z) {
  if (y < WALK) return false;
  if (x >= TX1 && x <= TX2 && z >= TZ1 && z <= D - 1) return y <= tunnelTop(x, z);
  if (y <= BAY_TOP && BAY_X.some(([a, b]) => x >= a && x <= b) && BAY_Z.some(([a, b]) => z >= a && z <= b)) return true;
  if (z >= ROOM_Z1 && z <= ROOM_Z2 && y <= ROOM_TOP && ROOMS.some((r) => x >= r.x1 && x <= r.x2)) return true;
  if (z >= ROOM_Z2 + 1 && z <= TZ1 - 1 && y <= WALK + 2 && ROOMS.some((r) => x >= r.door && x <= r.door + 1)) return true;
  if (z >= BLAST_DOOR.z[0] && z <= BLAST_DOOR.z[1] && y <= BLAST_DOOR.y2) {
    if (x >= BLAST_DOOR.west.pocket[0] && x <= BLAST_DOOR.east.pocket[1]) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Mountain fighter tunnel hangar
// ---------------------------------------------------------------------------
export function buildMountainFighterHangar(dimension, origin, rotation, variantId) {
  const { c, size } = ctx("mountain_fighter_hangar", dimension, origin, rotation, variantId);
  const B = c.B;
  const W = size.x, H = size.y;
  const idx = (x, y, z) => (y * D + z) * W + x;

  // 1) interior mask, then a 2-block dilation for the reinforced lining
  const N = W * H * D;
  const mask = new Uint8Array(N);
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) if (inside(x, y, z)) mask[idx(x, y, z)] = 1;
  const dilate = (src, r) => {
    let a = src;
    for (const axis of [0, 1, 2]) {
      const b = new Uint8Array(N);
      for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
        if (!a[idx(x, y, z)]) continue;
        for (let d = -r; d <= r; d++) {
          const nx = axis === 0 ? x + d : x, ny = axis === 1 ? y + d : y, nz = axis === 2 ? z + d : z;
          if (nx < 0 || ny < 0 || nz < 0 || nx >= W || ny >= H || nz >= D) continue;
          b[idx(nx, ny, nz)] = 1;
        }
      }
      a = b;
    }
    return a;
  };
  const d1 = dilate(mask, 1), d2 = dilate(mask, 2);
  const deep = c.P("minecraft:deepslate");
  for (let y = 0; y < H; y++) for (let z = 0; z < D; z++) for (let x = 0; x < W; x++) {
    const i = idx(x, y, z);
    if (mask[i]) { c.set(x, y, z, B.air); continue; }
    if (!d2[i]) continue;
    const floor = y === WALK - 1 && inside(x, WALK, z);
    if (floor) c.set(x, y, z, z >= D - 2 ? camo(c, x, z) : B.smooth);
    else if (d1[i]) c.set(x, y, z, y <= WALK + 1 && y >= WALK ? B.grey : B.lightGrey);
    else c.set(x, y, z, y === WALK - 2 ? B.concrete : deep);
  }

  // 2) floor markings: lit centreline, lead-in lines to each bay, stop bars, door threshold
  const lit = (x, z, n) => c.set(x, WALK - 1, z, n % 8 === 4 ? B.sea : B.yellow);
  for (let z = TZ1; z < D - 4; z++) lit(CX, z, z);
  for (const [bz1, bz2] of BAY_Z) {
    const bc = Math.round((bz1 + bz2) / 2);
    for (const [bx1, bx2] of BAY_X) {
      const west = bx1 < CX;
      for (let x = west ? bx1 + 4 : CX + 1; x <= (west ? CX - 1 : bx2 - 4); x++) lit(x, bc, x);
      const stopX = west ? bx1 + 4 : bx2 - 4;
      for (let z = bc - 3; z <= bc + 3; z++) c.set(stopX, WALK - 1, z, B.white);
      // bay edge hazard stripes where the bay meets the tunnel
      const edgeX = west ? bx2 : bx1;
      for (let z = bz1; z <= bz2; z++) if (Math.abs(z - bc) > 2) c.set(edgeX, WALK - 1, z, (z % 2) ? B.yellow : B.black);
      // flush floor lights and tie-down points
      for (const dz of [-8, 8]) for (const x of [bx1 + 8, bx1 + 18]) c.set(x, WALK - 1, bc + dz, B.sea);
      // tool lockers set into the back wall, clear of the jet
      const backX = west ? bx1 - 1 : bx2 + 1;
      for (const z of [bz1 + 1, bz1 + 2, bz2 - 2, bz2 - 1]) for (const y of [WALK, WALK + 1]) c.set(backX, y, z, c.barrel(west ? "east" : "west"));
      // ceiling lights
      for (let x = bx1 + 3; x <= bx2 - 2; x += 6) for (let z = bz1 + 3; z <= bz2 - 2; z += 6) c.set(x, BAY_TOP + 1, z, B.sea);
    }
  }
  for (let x = TX1; x <= TX2; x++) for (const z of [D - 7, D - 6]) c.set(x, WALK - 1, z, (x + z) % 2 ? B.yellow : B.black);
  // tunnel lighting: apex and haunch lights in the arch, wall lights low down
  for (let z = TZ1 + 2; z < D - 4; z += 6) {
    c.set(CX, tunnelTop(CX, z) + 1, z, B.sea);
    for (const x of [TX1 + 5, TX2 - 5]) c.set(x, tunnelTop(x, z) + 1, z, B.sea);
  }

  // 3) blast door, built shut (both leaves closed, pockets empty)
  for (let y = BLAST_DOOR.y1; y <= BLAST_DOOR.y2; y++) for (let li = 0; li < 2; li++) {
    for (let x = DOOR_SPAN[0]; x <= DOOR_SPAN[1]; x++) {
      const id = doorCell(x, y, li, 0);
      c.set(x, y, BLAST_DOOR.z[li], id === "air" ? B.air : c.P(id));
    }
  }
  // door frame: hazard-striped jambs and lintel on the inside face
  for (let y = BLAST_DOOR.y1; y <= BLAST_DOOR.y2 + 1; y++) for (const x of [TX1 - 1, TX2 + 1]) c.set(x, y, BLAST_DOOR.z[0] - 1, (y % 2) ? B.yellow : B.black);
  for (let x = TX1 - 1; x <= TX2 + 1; x++) c.set(x, BLAST_DOOR.y2 + 1, BLAST_DOOR.z[0] - 1, (x % 2) ? B.yellow : B.black);

  // 4) door controls: redstone lamps with a lever on top (any lit lamp opens the door)
  const lever = c.P("minecraft:lever", { lever_direction: "up_north_south", open_bit: false }, "minecraft:lever");
  for (const s of BLAST_DOOR.sensors) {
    c.set(s.x, s.y, s.z, B.lamp);
    c.set(s.x, s.y + 1, s.z, lever);
  }
  c.set(31, WALK - 2, D - 2, B.concrete); c.set(31, WALK - 2, D - 6, B.concrete);

  // 5) rear rooms
  for (const r of ROOMS) {
    if (r.type === "control") {
      // flight control: screen wall, consoles facing it, blast door console
      for (let x = r.x1; x <= r.x2; x++) for (let y = WALK + 1; y <= WALK + 3; y++) c.set(x, y, ROOM_Z1 - 1, (x + y) % 3 ? B.cyanGlass : B.sea);
      for (const x of [r.x1 + 1, r.x1 + 2, r.x2 - 2, r.x2 - 1]) {
        c.set(x, WALK, ROOM_Z1, B.blackstone);
        c.set(x, WALK + 1, ROOM_Z1, B.daylight);
        c.chair(x, WALK, ROOM_Z1 + 1, "north");
      }
      for (let x = r.x1 + 1; x <= r.x2 - 1; x += 3) c.set(x, ROOM_TOP + 1, 6, B.sea);
      c.set(BLAST_DOOR.sensors[2].x - 1, WALK, 6, B.blackstone);
      c.set(BLAST_DOOR.sensors[2].x + 1, WALK, 6, B.blackstone);
      c.set(r.x2, WALK, ROOM_Z2, c.barrel("north"));
    } else {
      furnishRoom(c, { x1: r.x1, z1: ROOM_Z1, x2: r.x2, z2: ROOM_Z2, walk: WALK, h: ROOM_TOP - WALK + 1, type: r.type, door: "south", doorU: r.door - r.x1 });
    }
  }
}

// ---------------------------------------------------------------------------
// Hidden fighter strip (straight) and far-end turn pad
// ---------------------------------------------------------------------------
function stripCell(c, x, z, edge) {
  c.set(x, SY - 1, z, c.B.concrete);
  c.set(x, SY, z, edge ? (hash(x, z) % 3 ? c.P("minecraft:coarse_dirt") : c.P("minecraft:moss_block")) : camo(c, x, z));
}

export function buildHiddenFighterStrip(dimension, origin, rotation, variantId) {
  const { c, size } = ctx("hidden_fighter_strip", dimension, origin, rotation, variantId);
  for (let z = 0; z < size.z; z++) {
    for (let x = 0; x < size.x; x++) stripCell(c, x, z, x === 0 || x === size.x - 1);
    // faint dashed centreline, flush edge lights every 8 blocks
    if (z % 8 < 4) c.set(13, SY, z, c.B.lightGrey);
    if (z % 8 === 2) { c.set(2, SY, z, c.B.sea); c.set(size.x - 3, SY, z, c.B.sea); }
  }
}

export function buildHiddenFighterStripTurnpad(dimension, origin, rotation, variantId) {
  const { c, size } = ctx("hidden_fighter_strip_turnpad", dimension, origin, rotation, variantId);
  const cx = 23, cz = 22, R = 22;
  const paved = (x, z) => {
    if (x < 0 || x >= size.x || z < 0 || z >= size.z) return false;
    if (z >= cz && x >= 10 && x <= 36) return true; // lead-in from the strip
    return Math.hypot(x - cx, z - cz) <= R + 0.5;
  };
  for (let x = 0; x < size.x; x++) for (let z = 0; z < size.z; z++) {
    if (!paved(x, z)) continue;
    const edge = !paved(x - 1, z) || !paved(x + 1, z) || !paved(x, z - 1) || (!paved(x, z + 1) && z < size.z - 1);
    stripCell(c, x, z, edge);
  }
  // turning guide: centreline in, round the pad, and lights on the rim
  for (let z = cz; z < size.z; z++) if (z % 8 < 4) c.set(cx, SY, z, c.B.lightGrey);
  for (let a = 0; a < 360; a += 2) {
    const r = a * Math.PI / 180;
    const x = Math.round(cx + Math.cos(r) * 14), z = Math.round(cz + Math.sin(r) * 14);
    c.set(x, SY, z, (a % 20) < 10 ? c.B.lightGrey : camo(c, x, z));
  }
  for (let a = 0; a < 360; a += 20) {
    const r = a * Math.PI / 180;
    const x = Math.round(cx + Math.cos(r) * (R - 2)), z = Math.round(cz + Math.sin(r) * (R - 2));
    if (z < cz + 18) c.set(x, SY, z, c.B.sea);
  }
}
