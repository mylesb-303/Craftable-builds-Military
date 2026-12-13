import { kit } from "../kit.js";
import { furnishRoom } from "../interiors.js";
import { asphalt, shoulder, blastPad, FONT, normaliseDesignator } from "./airfield.js";
import { reciprocalDesignator } from "./full_runways.js";
import { buildDoorShut, inDoorSlot } from "../door_geometry.js";

// ---------------------------------------------------------------------------
// Hidden Mountain Fighter Base (v1.13.1) — one build, dug into a mountain.
//
//   [control | ready room | armoury]
//   [B1][B2]  (turntable)  [B3][B4]     back hangars round a domed hub
//              RUNWAY DOOR              blast door; the glass VIEWING BRIDGE
//   ======== runway hall ========       spans the hall right above it
//   [A1][A2][A3][A4] side hangars       open straight onto the runway
//              MOUNTAIN DOOR            rock-camouflaged blast door in the cliff
//
// Taxi out of a hangar (A bays straight onto the runway; B bays across the
// turntable and under the bridge through the runway door), open the mountain
// door, take off down the hall and out; the doors close behind you.
// Excavation mode: only the hall, hangars and their 2-block lining are dug.
// ---------------------------------------------------------------------------

const WALK = 2;
const SY = WALK - 1;
const CX = 52;            // runway / hub centreline
const W = 105;
const HZ = 37, R = 24;    // hub centre and radius
const HALF = 18;          // hall half-width (37 wide inside)
const PAVED = 15;         // paved runway half-width (31 wide)
const BAY_TOP = WALK + 11;
const BACK_BAYS = [       // B hangars round the hub: [x1, x2, z1, z2, label]
  [2, 44, 13, 35, "B1"], [2, 44, 39, 61, "B2"], [60, 102, 13, 35, "B3"], [60, 102, 39, 61, "B4"]
];
const ROOMS = [
  { x1: 36, x2: 47, door: 40, type: "control" },
  { x1: 50, x2: 58, door: 53, type: "briefing" },
  { x1: 61, x2: 68, door: 64, type: "armoury" }
];
const ROOM_Z1 = 3, ROOM_Z2 = 10, ROOM_TOP = WALK + 4;
const IZ = 65;            // runway door layers 65 / 66
const RZ1 = 67;           // hall (and runway) starts here
const HALL_TOP = WALK + 20;
const IN_H = 13, OUT_H = 19; // door heights (rows above the floor, inclusive)
const BD = WALK + 14;     // viewing bridge deck (jets pass underneath: 14 rows clear)
const BZ1 = IZ + 2, BZ2 = IZ + 7; // bridge rows; BZ2 is the glass front
const SIDE_X = [6, CX - HALF - 1]; // A hangars on the west side of the hall
const SIDE_Z0 = IZ + 30;  // first A hangar
const PERSONNEL = [[92, 93, 62, 70], [71, 93, 69, 70]]; // walkway hub ↔ hall [x1, x2, z1, z2]

const GLYPHS = {
  ...FONT,
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"]
};

export const BASE_RUNWAY = { mountain_fighter_base: 160, mountain_fighter_base_long: 240 };

/** Geometry for a base whose hall/runway is rl blocks between the two doors. */
export function baseLayout(rl) {
  const OZ = RZ1 + rl;               // mountain door layers OZ (inside) / OZ + 1 (camouflaged outside)
  const D = OZ + 6;                  // 4-row recessed portal in front of the door
  const size = { x: W, y: HALL_TOP + 3, z: D };
  const sideBays = [0, 1, 2, 3].map((i) => {
    const z1 = SIDE_Z0 + i * 26;
    return [SIDE_X[0], SIDE_X[1], z1, z1 + 22, `A${i + 1}`];
  });
  const door = (name, z, h, camo, sensors, zone) => ({
    name, camo, z: [z, z + 1], y1: WALK, y2: WALK + h,
    west: { x1: CX - HALF, x2: CX, pocket: [CX - HALF - 19, CX - HALF - 1] },
    east: { x1: CX + 1, x2: CX + HALF, pocket: [CX + HALF + 1, CX + HALF + 18] },
    sensors, zone
  });
  const doors = [
    door("Runway door", IZ, IN_H, false, [
      { x: CX - HALF + 1, y: SY, z: IZ - 3 },   // hub side
      { x: CX - HALF + 1, y: SY, z: IZ + 4 },   // hall side
      { x: 42, y: WALK, z: 6 },                 // control room
      { x: CX - 3, y: BD + 1, z: BZ1 + 1 }      // viewing bridge
    ], [IZ - 10, IZ + 12]),
    door("Mountain door", OZ, OUT_H, "peaks", [
      { x: CX - HALF + 1, y: SY, z: OZ - 4 },   // inside the hall
      { x: CX - HALF - 1, y: SY, z: D - 2 },    // outside, in the portal
      { x: 45, y: WALK, z: 6 },                 // control room
      { x: CX + 3, y: BD + 1, z: BZ1 + 1 }      // viewing bridge
    ], [OZ - 14, D - 1])
  ];
  const envelope = [
    { x1: CX - PAVED, x2: CX + PAVED, y1: WALK, y2: WALK + 12, z1: RZ1, z2: OZ - 1 },
    { x1: CX - PAVED, x2: CX + PAVED, y1: WALK, y2: WALK + 10, z1: HZ - 15, z2: IZ - 1 },
    ...BACK_BAYS.map(([x1, x2, z1, z2]) => ({ x1: x1 + 2, x2: x2 - 2, y1: WALK, y2: WALK + 8, z1: z1 + 1, z2: z2 - 1 })),
    ...sideBays.map(([x1, x2, z1, z2]) => ({ x1: x1 + 2, x2, y1: WALK, y2: WALK + 8, z1: z1 + 1, z2: z2 - 1 }))
  ];
  return { rl, OZ, D, size, doors, envelope, sideBays };
}

export const BASE_SIZES = Object.fromEntries(Object.entries(BASE_RUNWAY).map(([id, rl]) => [id, baseLayout(rl).size]));
export const BASE_DOORS = Object.fromEntries(Object.entries(BASE_RUNWAY).map(([id, rl]) => [id, baseLayout(rl).doors]));
export const BASE_ENVELOPES = Object.fromEntries(Object.entries(BASE_RUNWAY).map(([id, rl]) => [id, baseLayout(rl).envelope]));

const hubTop = (d) => BAY_TOP + Math.round(5 * Math.sqrt(Math.max(0, 1 - (d / R) ** 2)));
const inBox = (x, z, [x1, x2, z1, z2]) => x >= x1 && x <= x2 && z >= z1 && z <= z2;

/**
 * Every hollow in the base is a vertical column from the floor (WALK) up to a
 * height, so the whole interior is a 2D height map: the top interior row of
 * column (x, z), or -1 where it is solid rock. Cheap enough to evaluate per
 * column on consoles (the v1.13.1 3D mask hung the script watchdog).
 */
function topAt(L, x, z) {
  let t = -1;
  for (const d of L.doors) if (z >= d.z[0] && z <= d.z[1] && x >= d.west.pocket[0] && x <= d.east.pocket[1]) t = Math.max(t, d.y2);
  if (Math.abs(x - CX) <= HALF) {
    if (z >= RZ1 && z <= L.OZ - 1) t = Math.max(t, HALL_TOP);           // runway hall
    else if (z >= HZ && z < IZ) t = Math.max(t, WALK + IN_H);           // hub → runway door passage
  }
  if (z >= L.OZ + 2 && z <= L.D - 1 && Math.abs(x - CX) <= HALF + 2) t = Math.max(t, HALL_TOP); // portal
  const d = Math.hypot(x - CX, z - HZ);
  if (d <= R + 0.3) t = Math.max(t, hubTop(d));
  if (BACK_BAYS.some((b) => inBox(x, z, b)) || L.sideBays.some((b) => inBox(x, z, b))) t = Math.max(t, BAY_TOP);
  if (z >= ROOM_Z1 && z <= ROOM_Z2 && ROOMS.some((r) => x >= r.x1 && x <= r.x2)) t = Math.max(t, ROOM_TOP);
  if (z > ROOM_Z2 && z <= HZ - R + 8 && ROOMS.some((r) => x >= r.door && x <= r.door + 1)) t = Math.max(t, WALK + 2);
  if (PERSONNEL.some((b) => inBox(x, z, b))) t = Math.max(t, WALK + 2);
  return t;
}

export function buildMountainFighterBase(id, dimension, origin, rotation, variantId, options = {}) {
  const L = baseLayout(BASE_RUNWAY[id]);
  const { size, OZ, D } = L;
  const c = kit(dimension, origin, rotation, size, variantId);
  const B = c.B;
  const H = size.y;
  const [zr1, zr2] = options.zRange ?? [0, D - 1];
  const warm = c.P("minecraft:ochre_froglight");

  // ---- 1) shell: interior air + 2-block reinforced lining (this section's rows only)
  // Height map with a 2-row margin, then 3×3 and 5×5 max filters: a cell is lining
  // within 1 (or 2) blocks of a hollow column, i.e. y in [WALK-r, maxTop+r].
  const z0 = Math.max(0, zr1 - 2), z1 = Math.min(D - 1, zr2 + 2), DZ = z1 - z0 + 1;
  const T = new Int16Array(W * DZ);
  for (let z = z0; z <= z1; z++) for (let x = 0; x < W; x++) T[(z - z0) * W + x] = topAt(L, x, z);
  const maxF = (src, r) => {
    const out = new Int16Array(W * DZ).fill(-1);
    for (let z = 0; z < DZ; z++) for (let x = 0; x < W; x++) {
      let m = -1;
      for (let dz = -r; dz <= r; dz++) {
        const zz = z + dz;
        if (zz < 0 || zz >= DZ) continue;
        for (let dx = -r; dx <= r; dx++) {
          const xx = x + dx;
          if (xx < 0 || xx >= W) continue;
          const v = src[zz * W + xx];
          if (v > m) m = v;
        }
      }
      out[z * W + x] = m;
    }
    return out;
  };
  const M1 = maxF(T, 1), M2 = maxF(T, 2);
  const deep = c.P("minecraft:deepslate"), bricks = c.P("minecraft:stone_bricks");
  const portalWall = [bricks, bricks, bricks, c.P("minecraft:cracked_stone_bricks")];
  const portalFloor = [c.P("minecraft:stone_bricks"), c.P("minecraft:mossy_stone_bricks")];
  for (let z = Math.max(z0, zr1); z <= Math.min(z1, zr2); z++) for (let x = 0; x < W; x++) {
    const k = (z - z0) * W + x, t = T[k], m1 = M1[k], m2 = M2[k];
    if (m2 < 0) continue; // solid mountain: untouched
    const portal = z >= OZ + 2;
    for (let y = SY - 1; y <= m2 + 2 && y < H; y++) {
      if (t >= 0 && y >= WALK && y <= t) { c.set(x, y, z, B.air); continue; }
      if (t >= 0 && y === SY) {
        const inHall = z >= RZ1 && z < OZ && Math.abs(x - CX) <= HALF;
        if (portal) c.set(x, y, z, portalFloor[(x * 7 + z * 3) % 5 ? 0 : 1]);
        else if (inHall) c.set(x, y, z, Math.abs(x - CX) > PAVED ? shoulder(c, x, z) : asphalt(c, x, z));
        else c.set(x, y, z, B.smooth);
        continue;
      }
      if (m1 >= 0 && y >= WALK - 1 && y <= m1 + 1) {
        if (portal) c.set(x, y, z, portalWall[(x + y) % 4]);
        else c.set(x, y, z, y <= WALK + 1 ? B.tile : bricks);
      } else c.set(x, y, z, y === SY - 1 ? B.concrete : deep);
    }
  }

  // ---- 2) runway markings (fighter runway style, takeoff toward the mountain door)
  const des = normaliseDesignator(options.designator) ?? { number: "27", side: "" };
  const designators = [des, reciprocalDesignator(des)];
  const thrO = OZ - 4, thrI = RZ1 + 10;
  const keyLen = 12, dText = 2 + keyLen + 4;
  const textEnd = dText + (des.side ? 45 : 21);
  for (let x = CX - PAVED; x <= CX + PAVED; x++) for (let z = RZ1; z < OZ; z++) {
    if (Math.abs(x - CX) === PAVED) c.set(x, SY, z, (z < thrI || z > thrO) ? blastPad(c, x, z) : B.white);
    else if (z < thrI || z > thrO) c.set(x, SY, z, blastPad(c, x, z));
  }
  for (let z = RZ1 + 2; z < OZ - 1; z++) {
    if (z % 6 === 3) { c.set(CX - PAVED - 1, SY, z, warm); c.set(CX + PAVED + 1, SY, z, warm); }
    if (z <= thrI + textEnd + 4 || z >= thrO - textEnd - 4) continue;
    const m = (((z - thrI) % 16) + 16) % 16;
    if (m >= 4 && m < 13) c.set(CX, SY, z, B.white);
    if (m === 0 || m === 8) c.set(CX, SY, z, B.sea);
  }
  const ends = [{ thr: thrO, sign: -1, flip: 1 }, { thr: thrI, sign: 1, flip: -1 }];
  const put = (end, a, d, b) => c.set(CX + end.flip * a, SY, end.thr + end.sign * d, b);
  const drawText = (end, text, dNear) => {
    const SX = 2, SZ = 3, glyphW = 5 * SX, gap = 2;
    let a0 = -Math.floor((text.length * glyphW + (text.length - 1) * gap) / 2);
    for (const ch of text) {
      const g = GLYPHS[ch];
      if (g) for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
        if (g[r][col] !== "1") continue;
        for (let i = 0; i < SX; i++) for (let j = 0; j < SZ; j++) put(end, a0 + col * SX + i, dNear + (6 - r) * SZ + j, B.white);
      }
      a0 += glyphW + gap;
    }
  };
  ends.forEach((end, i) => {
    for (let x = CX - PAVED; x <= CX + PAVED; x++) c.set(x, SY, end.thr, x % 2 ? c.P("minecraft:verdant_froglight") : B.white);
    for (let k = 0; k < 3; k++) {
      const aIn = 3 + k * 4;
      for (let w = 0; w < 3; w++) for (let d = 2; d < 2 + keyLen; d++) { put(end, aIn + w, d, B.white); put(end, -(aIn + w), d, B.white); }
    }
    const ds = designators[i];
    if (ds.side) { drawText(end, ds.side, dText); drawText(end, ds.number, dText + 24); } else drawText(end, ds.number, dText);
  });

  // ---- 3) wall lettering (A1.. on the hall wall, B1.. on the back hangar walls)
  const wallText = (text, x, zStart, zDir, yTop, block) => {
    let col0 = 0;
    for (const ch of text) {
      const g = GLYPHS[ch];
      if (g) for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
        if (g[r][col] !== "1") continue;
        for (let s = 0; s < 2; s++) c.set(x, yTop - r, zStart + zDir * ((col0 + col) * 2 + s), block);
      }
      col0 += 6;
    }
  };

  // ---- 4) hangars --------------------------------------------------------------
  const line = (ax, az, bx, bz, skipHub = true) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(ax + ((bx - ax) * i) / n), z = Math.round(az + ((bz - az) * i) / n);
      if (skipHub && Math.hypot(x - CX, z - HZ) < 10) continue;
      c.set(x, SY, z, (i % 16) === 8 ? B.sea : B.yellow);
    }
  };
  const fitBay = ([bx1, bx2, bz1, bz2, label], west, openX) => {
    const bc = Math.round((bz1 + bz2) / 2);
    const stopX = west ? bx1 + 4 : bx2 - 4;
    for (let z = bc - 3; z <= bc + 3; z++) c.set(stopX, SY, z, B.white);
    const backX = west ? bx1 - 1 : bx2 + 1;
    for (const z of [bz1 + 1, bz1 + 2, bz2 - 2, bz2 - 1]) for (const y of [WALK, WALK + 1]) c.set(backX, y, z, c.barrel(west ? "east" : "west"));
    // crates along the side walls at the back, clear of the wings
    for (const z of [bz1, bz2]) for (let k = 0; k < 3; k++) c.set(west ? bx1 + k : bx2 - k, WALK, z, k === 1 ? B.greenTerracotta : B.barrel);
    // yellow gantry rails under the ceiling and ceiling lights
    for (const gx of [bx1 + 8, bx1 + 20]) for (let z = bz1; z <= bz2; z++) c.set(gx, BAY_TOP, z, B.yellow);
    for (let x = bx1 + 3; x <= bx2 - 2; x += 6) for (let z = bz1 + 3; z <= bz2 - 2; z += 6) {
      if (Math.hypot(x - CX, z - HZ) > R - 1) c.set(x, BAY_TOP + 1, z, B.sea);
    }
    for (const dz of [-8, 8]) for (const x of [bx1 + 8, bx1 + 18, bx1 + 28]) c.set(x, SY, bc + dz, B.sea);
    // label on the back wall
    wallText(label, backX, west ? bc + 10 : bc - 10, west ? -1 : 1, WALK + 10, B.white);
    if (openX !== undefined) {
      // A hangars: hazard header and big label on the hall wall above the opening, red lights each side
      for (let z = bz1; z <= bz2; z++) c.set(openX, BAY_TOP + 1, z, z % 2 ? B.yellow : B.black);
      wallText(label, openX, bc + 10, -1, WALK + 19, B.white);
      for (const z of [bz1 - 2, bz2 + 2]) { c.set(openX, BAY_TOP - 1, z, c.P("minecraft:redstone_block")); c.set(openX, WALK + 6, z, warm); }
      // lead-in merges onto the runway toward the mountain door, clear of the runway numbers
      line(stopX, bc, CX - PAVED - 1, bc, false);
      line(CX - PAVED - 1, bc, CX - 12, bc + 6, false);
    }
    return bc;
  };
  for (const b of BACK_BAYS) {
    const west = b[0] < CX;
    const bc = fitBay(b, west);
    line(west ? b[0] + 4 : b[1] - 4, bc, west ? CX - 22 : CX + 22, bc);
    line(west ? CX - 22 : CX + 22, bc, CX, HZ);
  }
  for (const b of L.sideBays) fitBay(b, true, CX - HALF - 1);

  // hub: turntable, turning circle, line to the runway, hold line, dome lights
  for (let x = CX - 10; x <= CX + 10; x++) for (let z = HZ - 10; z <= HZ + 10; z++) {
    const d = Math.hypot(x - CX, z - HZ);
    if (d > 9.5) continue;
    const sector = Math.floor(((Math.atan2(z - HZ, x - CX) + Math.PI) / (Math.PI * 2)) * 8) % 8;
    c.set(x, SY, z, d > 8.5 ? B.blackstone : d < 1 ? B.sea : sector % 2 ? B.iron : c.P("minecraft:polished_deepslate"));
  }
  for (let a = 0; a < 360; a += 2) {
    const r = (a * Math.PI) / 180;
    c.set(Math.round(CX + Math.cos(r) * 16), SY, Math.round(HZ + Math.sin(r) * 16), a % 30 === 0 ? B.sea : B.yellow);
  }
  line(CX, HZ, CX, thrI - 1);
  for (let x = CX - PAVED; x <= CX + PAVED; x++) for (const z of [IZ - 6, IZ - 5]) c.set(x, SY, z, (x + z) % 2 ? B.yellow : B.black);
  for (const [r, step] of [[8, 60], [18, 30]]) for (let a = 0; a < 360; a += step) {
    const t = (a * Math.PI) / 180, x = Math.round(CX + Math.cos(t) * r), z = Math.round(HZ + Math.sin(t) * r);
    c.set(x, hubTop(Math.hypot(x - CX, z - HZ)) + 1, z, B.sea);
  }

  // ---- 5) hall: ceiling beams and warm light panels, wall lights ------------------
  const sideOpen = (z) => L.sideBays.some(([, , a, b]) => z >= a - 1 && z <= b + 1);
  for (let z = BZ2 + 3; z < OZ - 3; z++) {
    if (z % 8 === 0) for (let x = CX - HALF; x <= CX + HALF; x++) c.set(x, HALL_TOP, z, B.blackstone);
    if (z % 8 === 4) for (const x of [CX - 12, CX, CX + 12]) c.set(x, HALL_TOP + 1, z, warm);
    if (z % 8 === 4) {
      if (!sideOpen(z)) c.set(CX - HALF - 1, WALK + 7, z, warm);
      c.set(CX + HALF + 1, WALK + 7, z, warm);
    }
  }
  // crates and fuel drums along the east wall, between the lights
  for (let z = RZ1 + 30; z < OZ - 20; z += 16) for (let k = 0; k < 3; k++) c.set(CX + HALF, WALK, z + k, k === 1 ? B.greenTerracotta : B.barrel);

  // ---- 6) glass viewing bridge right over the runway door -------------------------
  const glass = c.P("minecraft:glass");
  for (let x = CX - HALF; x <= CX + HALF; x++) {
    for (let z = BZ1; z <= BZ2; z++) c.set(x, BD, z, z >= BZ2 - 1 ? glass : (x % 6 === 4 && z === BZ1 + 2) ? B.sea : B.andesite);
    const stairGap = (x >= CX - HALF && x <= CX - HALF + 1) || (x >= CX + HALF - 1 && x <= CX + HALF);
    for (let y = BD + 1; y <= HALL_TOP; y++) if (!(stairGap && y <= BD + 3)) c.set(x, y, BZ2, glass);
  }
  for (let x = CX - HALF + 3; x <= CX + HALF - 3; x += 3) {
    if (Math.abs(x - CX) === 3) continue; // door consoles go here
    c.set(x, BD + 1, BZ2 - 2, B.blackstone); c.set(x, BD + 2, BZ2 - 2, B.daylight);
    c.chair(x, BD + 1, BZ2 - 3, "south");
  }
  for (const x of [CX - 12, CX, CX + 12]) c.set(x, HALL_TOP + 1, BZ1 + 2, warm);
  // 2-wide stairs up from the hall floor at each side, landing at the bridge's end doors
  for (const sx of [CX - HALF, CX + HALF - 1]) for (let i = 0; i <= 14; i++) for (const x of [sx, sx + 1]) {
    const z = BZ2 + 1 + (14 - i);
    c.set(x, WALK + i, z, c.stairs("minecraft:polished_deepslate_stairs", "north"));
    if (i > 0) c.fill(x, WALK, z, x, WALK + i - 1, z, B.tile);
  }
  for (let i = 1; i <= 14; i++) { const z = BZ2 + 1 + (14 - i); c.set(CX - HALF + 2, WALK + i + 1, z, B.rail); c.set(CX + HALF - 2, WALK + i + 1, z, B.rail); }

  // ---- 7) blast doors (built shut), hazard frames, red lights, redstone controls --
  const lever = c.P("minecraft:lever", { lever_direction: "up_north_south", open_bit: false }, "minecraft:lever");
  for (const d of L.doors) {
    buildDoorShut(c, d);
    for (const fz of [d.z[0] - 1, d.z[1] + 1]) {
      if (d.camo && fz === d.z[1] + 1) continue; // nothing on the cliff side to give it away
      for (let y = d.y1; y <= d.y2 + 1; y++) for (const x of [CX - HALF - 1, CX + HALF + 1]) c.set(x, y, fz, (y % 2) ? B.yellow : B.black);
      if (!(d === L.doors[0] && fz > d.z[1])) for (let x = CX - HALF - 1; x <= CX + HALF + 1; x++) c.set(x, d.y2 + 1, fz, (x % 2) ? B.yellow : B.black);
      for (const x of [CX - HALF - 1, CX + HALF + 1]) c.set(x, d.y2 + 2, fz, c.P("minecraft:redstone_block"));
    }
    for (const s of d.sensors) {
      c.set(s.x, s.y, s.z, B.lamp);
      c.set(s.x, s.y + 1, s.z, lever);
      if (s.y === SY) c.set(s.x, SY - 1, s.z, B.concrete);
    }
  }
  // bridge console markers: yellow = runway door, green = mountain door
  c.set(CX - 3, BD + 1, BZ1, B.yellow); c.set(CX + 3, BD + 1, BZ1, c.P("minecraft:lime_concrete"));
  // portal: warm lights in the overhang and along the ledge
  for (const x of [CX - 12, CX, CX + 12]) c.set(x, HALL_TOP + 1, OZ + 3, warm);
  for (let x = CX - HALF; x <= CX + HALF; x += 6) c.set(x, SY, D - 1, warm);

  // ---- 8) rear rooms --------------------------------------------------------------
  for (const r of ROOMS) {
    if (r.type === "control") {
      for (let x = r.x1; x <= r.x2; x++) for (let y = WALK + 1; y <= WALK + 3; y++) c.set(x, y, ROOM_Z1 - 1, (x + y) % 3 ? B.cyanGlass : B.sea);
      for (const x of [r.x1 + 1, r.x1 + 2, r.x2 - 2, r.x2 - 1]) {
        c.set(x, WALK, ROOM_Z1, B.blackstone);
        c.set(x, WALK + 1, ROOM_Z1, B.daylight);
        c.chair(x, WALK, ROOM_Z1 + 1, "north");
      }
      c.set(42, WALK, 5, B.yellow); c.set(42, WALK + 1, 5, B.yellow);
      c.set(45, WALK, 5, c.P("minecraft:lime_concrete")); c.set(45, WALK + 1, 5, c.P("minecraft:lime_concrete"));
      for (let x = r.x1 + 1; x <= r.x2 - 1; x += 3) for (const z of [5, 9]) c.set(x, ROOM_TOP + 1, z, B.sea);
      c.set(r.x2, WALK, ROOM_Z2, c.barrel("north"));
    } else {
      furnishRoom(c, { x1: r.x1, z1: ROOM_Z1, x2: r.x2, z2: ROOM_Z2, walk: WALK, h: ROOM_TOP - WALK + 1, type: r.type, door: "south", doorU: r.door - r.x1 });
    }
  }
  // personnel walkway lights
  for (const [x1, x2, za, zb] of PERSONNEL) for (let x = x1; x <= x2; x += 4) for (let z = za; z <= zb; z += 4) c.set(x, WALK + 3, z, B.sea);
}

export const buildMountainFighterBaseStd = (d, o, r, v, opts) => buildMountainFighterBase("mountain_fighter_base", d, o, r, v, opts);
export const buildMountainFighterBaseLong = (d, o, r, v, opts) => buildMountainFighterBase("mountain_fighter_base_long", d, o, r, v, opts);
