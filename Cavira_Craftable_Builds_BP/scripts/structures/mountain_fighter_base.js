import { kit } from "../kit.js";
import { furnishRoom } from "../interiors.js";
import { asphalt, shoulder, blastPad, FONT, normaliseDesignator } from "./airfield.js";
import { reciprocalDesignator } from "./full_runways.js";
import { buildDoorShut } from "../door_geometry.js";
import { carve, arch } from "../cavern.js";

// ---------------------------------------------------------------------------
// Hidden Mountain Fighter Base (v1.15) — one build, three levels.
//
//  RUNWAY LEVEL (dug into the mountain, rounded like the hardened shelter)
//    lift hall (dome) with a 25×25 AIRCRAFT LIFT; glass viewing bridge
//    arched runway tunnel, side hangars A1-A8, arched mountain door that sinks
//    into a pit, rough rock portal
//  HANGAR LEVEL 1 (24 blocks below)
//    lift lobby (dome), hangar corridor with 8 hangars B1-B8, 2-wide stair
//    tunnel up to the lift hall, switchback stairs down to level 2
//  HANGAR LEVEL 2 (48 blocks below)
//    lift lobby, hangar corridor with 8 hangars C1-C8, command centre (map
//    room with item-frame map table, operations room), support wing
//    (briefing, mess, armoury, bunks)
//
// The lift works like the Navy carrier lift: the platform moves a block at a
// time and carries whatever stands on it. Excavation mode: only the hollows
// and their 2-block lining are dug.
// ---------------------------------------------------------------------------

const DOOR_H = 16;          // tunnel / door height at the centre
const WALK = 51;            // runway-level floor row (pits and the hangar levels sit below)
const SY = WALK - 1;        // runway-level floor surface
const UW1 = WALK - 24;      // hangar level 1 floor row
const UW2 = WALK - 48;      // hangar level 2 floor row (command centre, support wing)
const UW = UW2;
const UH = 14;              // hangar-level vault height
const CX = 52;
const W = 105;
const HALL_A = 15.5;        // runway tunnel half-width (31 wide)
const PAVED = 13;
const PORTAL = { a: 17.5, h: 18 };
const BAY_H = 12;
const LZ = 22, LR = 21;     // lift hall centre and radius (runway level)
const LIFT = { x1: CX - 12, x2: CX + 12, z1: LZ - 12, z2: LZ + 12 };
const BD = WALK + 8;        // bridge deck: 8 rows clear underneath
const BZ1 = LZ + LR + 1, BZ2 = BZ1 + 5;
const RZ1 = BZ2 + 1;        // runway starts in front of the bridge
const SIDE_Z0 = RZ1 + 24;
const LOBBY_R = 23;
const CORRIDOR = { z1: LZ, z2: LZ + 126 };
const levelBays = (p) => [[8, CX - 6], [CX + 6, 96]].flatMap(([x1, x2], s) =>
  [0, 1, 2, 3].map((i) => [x1, x2, LZ + 34 + i * 26, `${p}${s * 4 + i + 1}`]));
const L1_BAYS = levelBays("B"), L2_BAYS = levelBays("C");
const LOWER_BAYS = [...L1_BAYS, ...L2_BAYS];
// switchback stairs from the end of the level-1 corridor down to the end of the level-2 corridor:
// flight A (west) descends south 12, landing, flight B (east) descends north 12
const SB = { z0: CORRIDOR.z2 + 1, z1: CORRIDOR.z2 + 12, land: CORRIDOR.z2 + 13 };
const CMD = { x1: 3, x2: 27, z1: 3, z2: 41, split: 25 };            // command centre (map room | operations)
const WING = { x2: 100, cz1: LZ + 2, cz2: LZ + 5 };                   // support wing corridor (beside the stair tunnel)
// north-room doors pass under the stair tunnel, so they sit where it is still high overhead (x <= 89)
const WING_ROOMS = [
  { x1: 76, x2: 86, z1: 3, z2: 16, type: "briefing", door: 80 },
  { x1: 88, x2: 100, z1: 3, z2: 16, type: "mess", door: 88 },
  { x1: 76, x2: 86, z1: 29, z2: 41, type: "armoury", door: 80 },
  { x1: 88, x2: 100, z1: 29, z2: 41, type: "bunks", door: 93 }
];
const STAIR = { x1: CX + 21, x2: CX + 44, z1: LZ, z2: LZ + 1 }; // runway level → level 1, descends east, 24 rows

const GLYPHS = {
  ...FONT,
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"]
};

export const BASE_RUNWAY = { mountain_fighter_base: 160, mountain_fighter_base_long: 240 };
const hallRows = (dx) => arch(dx, HALL_A, DOOR_H);

/** Geometry for a base whose runway (bridge to door) is rl blocks long. */
export function baseLayout(rl) {
  const OZ = RZ1 + rl;
  const D = OZ + 6;
  const size = { x: W, y: WALK + PORTAL.h + 3, z: D };
  const sideBays = [0, 1, 2, 3].flatMap((i) => [
    [6, CX - 6, SIDE_Z0 + 11 + i * 26, `A${i + 1}`],
    [CX + 6, W - 7, SIDE_Z0 + 11 + i * 26, `A${i + 5}`]
  ]);
  const cols = [];
  for (let x = CX - 15; x <= CX + 15; x++) cols.push(hallRows(x - CX));
  const door = {
    kind: "lift", name: "Mountain door", camo: true, z: [OZ, OZ + 1], x1: CX - 15, x2: CX + 15, y0: WALK, cols,
    sensors: [
      { x: CX - 13, y: SY, z: OZ - 4 },     // inside the tunnel
      { x: CX - 15, y: SY, z: D - 2 },      // outside, at the side of the rock portal
      { x: 18, y: UW, z: 33 },              // command centre (operations room)
      { x: CX, y: BD, z: BZ1 + 1 }          // viewing bridge (lamp in the glass floor)
    ],
    zone: [OZ - 14, D - 1]
  };
  const lift = {
    kind: "platform", name: "Aircraft lift", ...LIFT, yTop: SY, yBot: UW2 - 1,
    stops: [{ y: SY, name: "runway level" }, { y: UW1 - 1, name: "hangar level 1" }, { y: UW2 - 1, name: "hangar level 2" }],
    sensors: [
      { x: CX - 16, y: SY, z: LZ, stop: 0 },        // runway level, beside the lift: calls it up here
      { x: CX - 16, y: UW1 - 1, z: LZ, stop: 1 },   // level 1, beside the lift
      { x: CX - 16, y: UW2 - 1, z: LZ, stop: 2 },   // level 2, beside the lift
      { x: 14, y: UW2, z: 33 }                      // command centre: up to the runway, or down when it is there
    ],
    zone: [LZ - 12, LZ + 12]
  };
  const envelope = [
    { x1: CX - 10, x2: CX + 10, y1: WALK, y2: WALK + 10, z1: RZ1 + 12, z2: OZ - 1 },
    { x1: CX - 10, x2: CX + 10, y1: WALK, y2: BD - 1, z1: LZ - 10, z2: RZ1 + 11 },
    ...sideBays.map(([x1, x2, bc]) => (x1 < CX
      ? { x1: x1 + 3, x2, y1: WALK, y2: WALK + 6, z1: bc - 9, z2: bc + 9 }
      : { x1, x2: x2 - 3, y1: WALK, y2: WALK + 6, z1: bc - 9, z2: bc + 9 })),
    ...[[UW1, L1_BAYS], [UW2, L2_BAYS]].flatMap(([fy, bays]) => [
      { x1: CX - 10, x2: CX + 10, y1: fy, y2: fy + 8, z1: LIFT.z2 + 2, z2: CORRIDOR.z2 - 4 }, // the lift's guard rails stand inside the shaft edge
      ...bays.map(([x1, x2, bc]) => (x1 < CX
        ? { x1: x1 + 3, x2, y1: fy, y2: fy + 6, z1: bc - 9, z2: bc + 9 }
        : { x1, x2: x2 - 3, y1: fy, y2: fy + 6, z1: bc - 9, z2: bc + 9 }))
    ])
  ];
  return { rl, OZ, D, size, doors: [door, lift], envelope, sideBays };
}

export const BASE_SIZES = Object.fromEntries(Object.entries(BASE_RUNWAY).map(([id, rl]) => [id, baseLayout(rl).size]));
export const BASE_DOORS = Object.fromEntries(Object.entries(BASE_RUNWAY).map(([id, rl]) => [id, baseLayout(rl).doors]));
export const BASE_ENVELOPES = Object.fromEntries(Object.entries(BASE_RUNWAY).map(([id, rl]) => [id, baseLayout(rl).envelope]));
export const BASE_FOUNDATION = WALK;

const bayRows = (dz) => arch(dz, 11, BAY_H);
const inBay = (x, z, [x1, x2, bc]) => x >= x1 && x <= x2 && Math.abs(z - bc) <= 11;

/** Runway level: lift hall dome, tunnel, side hangars, portal. */
function upperRows(L, x, z) {
  let n = 0;
  if (z >= LZ && z <= L.D - 1) n = Math.max(n, z >= L.OZ + 2 ? arch(x - CX, PORTAL.a, PORTAL.h) : hallRows(x - CX));
  const d = Math.hypot(x - CX, z - LZ);
  if (d <= LR + 0.5) n = Math.max(n, arch(d, LR, DOOR_H));
  for (const b of L.sideBays) if (inBay(x, z, b)) n = Math.max(n, bayRows(z - b[2]));
  return n;
}

/** Both hangar levels: lobby dome, corridor, 8 hangars. */
function hangarRows(x, z, bays) {
  let n = 0;
  const d = Math.hypot(x - CX, z - LZ);
  if (d <= LOBBY_R + 0.5) n = Math.max(n, arch(d, LOBBY_R, UH));
  if (z >= CORRIDOR.z1 && z <= CORRIDOR.z2) n = Math.max(n, arch(x - CX, 15, UH));
  for (const b of bays) if (inBay(x, z, b)) n = Math.max(n, bayRows(z - b[2]));
  return n;
}

/** Level 1: hangars plus the passage from the foot of the runway stair tunnel. */
function level1Rows(x, z) {
  let n = hangarRows(x, z, L1_BAYS);
  if (x >= CX + 20 && x <= WING.x2 && z >= WING.cz1 && z <= WING.cz2) n = Math.max(n, 4);
  return n;
}

/** Level 2: hangars, command centre, support wing. */
function lowerRows(x, z) {
  let n = hangarRows(x, z, L2_BAYS);
  if (x >= CMD.x1 && x <= CMD.x2 && z >= CMD.z1 && z <= CMD.z2 && z !== CMD.split && z !== CMD.split + 1) n = Math.max(n, 7);
  if (x >= 13 && x <= 14 && (z === CMD.split || z === CMD.split + 1)) n = Math.max(n, 3);         // map room ↔ operations
  if (x >= CMD.x2 + 1 && x <= CX - LOBBY_R + 2 && z >= LZ - 1 && z <= LZ) n = Math.max(n, 4);       // command centre ↔ lobby
  if (x >= CX + 20 && x <= WING.x2 && z >= WING.cz1 && z <= WING.cz2) n = Math.max(n, 4);          // wing corridor
  for (const r of WING_ROOMS) {
    if (x >= r.x1 && x <= r.x2 && z >= r.z1 && z <= r.z2) n = Math.max(n, 5);
    const toCorr = r.z2 < LZ ? z > r.z2 && z < WING.cz1 : z < r.z1 && z > WING.cz2;
    if (toCorr && x >= r.door && x <= r.door + 1) n = Math.max(n, 3);
  }
  return n;
}

export function buildMountainFighterBase(id, dimension, origin, rotation, variantId, options = {}) {
  const L = baseLayout(BASE_RUNWAY[id]);
  const { size, OZ, D } = L;
  const [door, lift] = L.doors;
  const c = kit(dimension, origin, rotation, size, variantId);
  const B = c.B;
  const warm = c.P("minecraft:ochre_froglight");
  const rock = ["minecraft:stone", "minecraft:andesite", "minecraft:tuff", "minecraft:cobblestone", "minecraft:mossy_cobblestone", "minecraft:cobbled_deepslate", "minecraft:stone"].map((i) => c.P(i));
  const rockAt = (x, y, z) => rock[(((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0) % rock.length];
  const bricks = c.P("minecraft:stone_bricks"), deep = c.P("minecraft:deepslate"), rib = c.P("minecraft:polished_blackstone_bricks");
  const moss = c.P("minecraft:moss_block");

  // ---- 1) dig both levels, the lift shaft, the stair tunnel and the door pit ------
  const layers = [
    { x1: 0, x2: W - 1, z1: 0, z2: D - 1, floor: WALK, rows: (x, z) => upperRows(L, x, z) },          // 0 runway level
    { x1: 0, x2: W - 1, z1: 0, z2: CORRIDOR.z2 + 2, floor: UW1, rows: level1Rows },                     // 1 hangar level 1
    { x1: 0, x2: W - 1, z1: 0, z2: CORRIDOR.z2 + 2, floor: UW2, rows: lowerRows },                      // 2 hangar level 2
    { ...LIFT, floor: UW2 - 1, rows: () => SY - (UW2 - 1) + 1 },                                        // 3 lift shaft
    { ...STAIR, floor: (x) => WALK - (x - (CX + 20)), rows: () => 4 },                                  // 4 stair tunnel
    { x1: door.x1, x2: door.x2, z1: OZ, z2: OZ + 1, floor: (x) => WALK - door.cols[x - door.x1], rows: (x) => door.cols[x - door.x1] }, // 5 door pit
    { x1: CX - 2, x2: CX - 1, z1: SB.z0, z2: SB.z1, floor: (x, z) => UW1 - (z - CORRIDOR.z2), rows: () => 4 },   // 6 flight A
    { x1: CX - 2, x2: CX + 2, z1: SB.land, z2: SB.land + 1, floor: UW1 - 12, rows: () => 4 },                    // 7 landing
    { x1: CX + 1, x2: CX + 2, z1: SB.z0, z2: SB.z1, floor: (x, z) => UW1 - 12 - (SB.land - z), rows: () => 4 }    // 8 flight B
  ];
  const flightFace = { 4: c.stairs("minecraft:polished_deepslate_stairs", "west"), 6: c.stairs("minecraft:polished_deepslate_stairs", "north"), 8: c.stairs("minecraft:polished_deepslate_stairs", "south") };
  const { hollow } = carve(c, {
    W, D, H: size.y, zRange: options.zRange, layers,
    material: (x, y, z, kind, li) => {
      const portal = li === 0 && z >= OZ + 2;
      if (portal) return kind === "floor" && (x * 7 + z * 5) % 6 === 0 ? moss : rockAt(x, y, z);
      if (li === 5 || li === 3) return kind === "floor" ? B.concrete : kind === "inner" ? B.tile : deep;
      if (kind === "floor") {
        if (flightFace[li]) return flightFace[li];
        if (li === 0 && z >= RZ1 && z < OZ + 2 && Math.abs(x - CX) <= 15) return Math.abs(x - CX) > PAVED ? shoulder(c, x, z) : asphalt(c, x, z);
        return B.smooth;
      }
      if (kind === "outer") return deep;
      const base = li === 1 || li >= 6 ? UW1 : li === 2 ? UW2 : WALK;
      if (li === 0 && Math.abs(x - CX) <= 18 && z >= RZ1 && z < OZ && z % 8 === 0) return rib;
      return y <= base + 1 ? B.tile : bricks;
    }
  });

  // ---- 2) runway markings --------------------------------------------------------
  const des = normaliseDesignator(options.designator) ?? { number: "27", side: "" };
  const designators = [des, reciprocalDesignator(des)];
  const thrO = OZ - 4, thrI = RZ1 + 16;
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
      const aIn = 2 + k * 4;
      for (let w = 0; w < 3; w++) for (let d = 2; d < 2 + keyLen; d++) { put(end, aIn + w, d, B.white); put(end, -(aIn + w), d, B.white); }
    }
    const ds = designators[i];
    if (ds.side) { drawText(end, ds.side, dText); drawText(end, ds.number, dText + 24); } else drawText(end, ds.number, dText);
  });
  for (let z = RZ1 + 4; z < OZ - 2; z += 8) for (const dx of [-9, 0, 9]) c.set(CX + dx, WALK + hallRows(dx), z, warm);

  // ---- 3) hangars on both levels -------------------------------------------------
  const line = (ax, az, bx, bz, y) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(ax + ((bx - ax) * i) / n), z = Math.round(az + ((bz - az) * i) / n);
      if (x >= LIFT.x1 - 2 && x <= LIFT.x2 + 2 && z >= LIFT.z1 - 2 && z <= LIFT.z2 + 2) continue;
      c.set(x, y, z, (i % 16) === 8 ? B.sea : B.yellow);
    }
  };
  const floorText = (text, xNear, z, y, block, west) => {
    const sx = west ? -1 : 1;
    let col0 = 0;
    for (const ch of text) {
      const g = GLYPHS[ch];
      if (g) for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
        if (g[r][col] !== "1") continue;
        for (let s = 0; s < 2; s++) c.set(xNear + sx * ((6 - r) * 2 + s), y, z - sx * (6 - (col0 + col)), block);
      }
      col0 += 7;
    }
  };
  const wallText = (text, x, zStart, zDir, yTop) => {
    let col0 = 0;
    for (const ch of text) {
      const g = GLYPHS[ch];
      if (g) for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) if (g[r][col] === "1") c.set(x, yTop - r, zStart + zDir * (col0 + col), B.white);
      col0 += 6;
    }
  };
  const fitBay = ([bx1, bx2, bc, label], west, floorY) => {
    const base = floorY + 1;
    const stopX = west ? bx1 + 5 : bx2 - 5;
    for (let z = bc - 3; z <= bc + 3; z++) c.set(stopX, floorY, z, B.white);
    const backX = west ? bx1 - 1 : bx2 + 1;
    for (const z of [bc - 8, bc - 7, bc + 7, bc + 8]) for (const y of [base, base + 1]) c.set(backX, y, z, c.barrel(west ? "east" : "west"));
    for (const z of [bc - 10, bc + 10]) for (let k = 0; k < 3; k++) c.set(west ? bx1 + k : bx2 - k, base, z, k === 1 ? B.greenTerracotta : B.barrel);
    for (const gx of [bx1 + 9, bx1 + 21]) for (let z = bc - 5; z <= bc + 5; z++) c.set(gx, base + bayRows(z - bc) - 1, z, B.yellow);
    for (let x = bx1 + 3; x <= bx2 - 2; x += 6) c.set(x, base + BAY_H, bc, B.sea);
    for (const dz of [-8, 8]) for (const x of [bx1 + 8, bx1 + 18, bx1 + 28]) c.set(x, floorY, bc + dz, B.sea);
    wallText(label, backX, west ? bc + 5 : bc - 5, west ? -1 : 1, base + 9);
    const sx = west ? -1 : 1;
    line(stopX, bc, CX + sx * (PAVED + 1), bc, floorY);
    line(CX + sx * (PAVED + 1), bc, CX + sx * 12, bc + 6, floorY);
    floorText(label, CX + sx * 17, bc, floorY, B.yellow, west);
  };
  for (const b of L.sideBays) fitBay(b, b[0] < CX, SY);
  for (const b of L1_BAYS) fitBay(b, b[0] < CX, UW1 - 1);
  for (const b of L2_BAYS) fitBay(b, b[0] < CX, UW2 - 1);

  // ---- 4) aircraft lift: platform (built up), hazard frame, shaft lights ----------
  buildDoorShut(c, lift);
  for (const y of [SY, UW1 - 1, UW2 - 1]) for (let x = LIFT.x1 - 2; x <= LIFT.x2 + 2; x++) for (let z = LIFT.z1 - 2; z <= LIFT.z2 + 2; z++) {
    if (x < LIFT.x1 || x > LIFT.x2 || z < LIFT.z1 || z > LIFT.z2) c.set(x, y, z, (x + z) % 2 ? B.yellow : B.black);
  }
  for (let y = UW2 + 2; y < SY - 2; y += 5) for (const [x, z] of [[LIFT.x1 - 1, LZ], [LIFT.x2 + 1, LZ], [CX, LIFT.z1 - 1], [CX, LIFT.z2 + 1]]) {
    if (!hollow(x, y, z)) c.set(x, y, z, B.sea);                  // shaft wall lights (not where a lobby opens onto the shaft)
  }
  line(CX, LIFT.z2 + 3, CX, thrI - 1, SY);
  for (const fy of [UW1, UW2]) {
    line(CX, LIFT.z2 + 3, CX, CORRIDOR.z2 - 4, fy - 1);
    for (let z = LZ + 26; z < CORRIDOR.z2; z += 8) for (const dx of [-8, 0, 8]) c.set(CX + dx, fy + arch(dx, 15, UH), z, warm);
  }
  for (const [r, step] of [[8, 60], [17, 30]]) for (let a = 0; a < 360; a += step) {
    const t = (a * Math.PI) / 180, x = Math.round(CX + Math.cos(t) * r), z = Math.round(LZ + Math.sin(t) * r);
    c.set(x, WALK + Math.max(upperRows(L, x, z), 1), z, B.sea);
    c.set(x, UW1 + Math.max(level1Rows(x, z), 1), z, B.sea);
    c.set(x, UW2 + Math.max(lowerRows(x, z), 1), z, B.sea);
  }
  // switchback stairs: lights in the landing and down the flights, level signs at the top and bottom
  for (const x of [CX - 2, CX + 2]) c.set(x, UW1 - 12 + 4, SB.land + 1, B.sea);
  for (const z of [SB.z0 + 4, SB.z0 + 9]) { c.set(CX - 2, UW1 - (z - CORRIDOR.z2) + 4, z, B.sea); c.set(CX + 2, UW1 - 12 - (SB.land - z) + 4, z, B.sea); }

  // ---- 5) glass viewing bridge with ladder columns ---------------------------------
  const glass = c.P("minecraft:glass");
  for (let x = CX - 15; x <= CX + 15; x++) {
    const top = WALK + hallRows(x - CX) - 1;
    if (top <= BD) continue;
    const roof = Math.min(BD + 4, top);
    for (let z = BZ1; z <= BZ2; z++) { c.set(x, BD, z, glass); if (roof === BD + 4) c.set(x, roof, z, glass); }
    for (let y = BD + 1; y <= Math.min(top, BD + 3); y++) { c.set(x, y, BZ1, glass); c.set(x, y, BZ2, glass); }
  }
  for (const [px, lx, face] of [[CX - 12, CX - 11, "east"], [CX + 12, CX + 11, "west"]]) {
    const z = BZ1 + 3;
    c.fill(px, WALK, z, px, BD - 1, z, B.blackstone);
    for (let y = WALK; y <= BD; y++) c.set(lx, y, z, c.ladder(face));
  }

  // ---- 6) mountain door (built shut) and rock portal lip --------------------------
  buildDoorShut(c, door);
  for (const z of [OZ - 2, OZ - 1]) for (let x = CX - 17; x <= CX + 17; x++) c.set(x, WALK + hallRows(x - CX), z, (x + z) % 2 ? B.yellow : B.black);
  for (const dx of [-12, 12]) c.set(CX + dx, WALK + hallRows(dx), OZ - 4, c.P("minecraft:redstone_block"));
  for (let x = CX - 17; x <= CX + 17; x++) for (const z of [D - 1, D - 2]) {
    const top = WALK + arch(x - CX, PORTAL.a, PORTAL.h) - 1;
    const drop = ((x * 31 + z * 17) >>> 0) % 3;
    for (let y = top - drop + 1; y <= top; y++) if (y > WALK + DOOR_H - 3 || Math.abs(x - CX) > 14) c.set(x, y, z, rockAt(x, y, z));
  }

  // ---- 7) controls: levers for the door, buttons for the lift ---------------------
  const lever = c.P("minecraft:lever", { lever_direction: "up_north_south", open_bit: false }, "minecraft:lever");
  const button = c.P("minecraft:stone_button", { facing_direction: 1, button_pressed_bit: false }, "minecraft:stone_button");
  for (const s of door.sensors) { c.set(s.x, s.y, s.z, B.lamp); c.set(s.x, s.y + 1, s.z, lever); }
  for (const s of lift.sensors) { c.set(s.x, s.y, s.z, B.lamp); c.set(s.x, s.y + 1, s.z, button); }

  // ---- 8) command centre: map room + operations room -----------------------------
  const cy = UW;
  for (let x = 8; x <= 22; x++) for (let z = 7; z <= 19; z++) {
    const rim = x === 8 || x === 22 || z === 7 || z === 19;
    c.set(x, cy, z, rim ? B.blackstone : c.P("minecraft:polished_deepslate"));
    if (!rim) c.set(x, cy + 1, z, c.itemFrame("up"));
  }
  for (let z = 4; z <= 22; z++) for (let y = cy + 1; y <= cy + 4; y++) c.set(CMD.x1 - 1, y, z, (y + z) % 3 ? B.cyanGlass : B.sea);
  for (let x = 6; x <= 24; x += 3) { c.set(x, cy, CMD.z1, B.blackstone); c.set(x, cy + 1, CMD.z1, B.daylight); c.chair(x, cy, CMD.z1 + 1, "north"); }
  for (let x = 5; x <= 25; x += 5) for (const z of [9, 17]) c.set(x, cy + 7, z, B.sea);
  for (let x = CMD.x1; x <= CMD.x2; x++) for (let y = cy + 1; y <= cy + 3; y++) c.set(x, y, CMD.z2 + 1, (x + y) % 3 ? B.cyanGlass : B.sea);
  for (let x = 6; x <= 24; x += 3) { c.set(x, cy, CMD.z2 - 2, B.blackstone); c.set(x, cy + 1, CMD.z2 - 2, B.daylight); c.chair(x, cy, CMD.z2 - 3, "south"); }
  c.set(14, cy, 32, B.yellow);                                  // lift console marker (button on the lamp at z 33)
  c.set(18, cy, 32, c.P("minecraft:lime_concrete"));            // door console marker (lever on the lamp at z 33)
  for (let x = 5; x <= 25; x += 5) c.set(x, cy + 7, 34, B.sea);

  // ---- 9) support wing rooms -----------------------------------------------------
  for (const r of WING_ROOMS) {
    const doorSouth = r.z2 < LZ;
    furnishRoom(c, { x1: r.x1, z1: r.z1, x2: r.x2, z2: r.z2, walk: UW, h: 5, type: r.type, door: doorSouth ? "south" : "north", doorU: r.door - r.x1 });
  }
  for (const fy of [UW1, UW2]) for (let x = CX + 22; x <= WING.x2; x += 6) c.set(x, fy + 4, LZ + 3, B.sea);
}

export const buildMountainFighterBaseStd = (d, o, r, v, opts) => buildMountainFighterBase("mountain_fighter_base", d, o, r, v, opts);
export const buildMountainFighterBaseLong = (d, o, r, v, opts) => buildMountainFighterBase("mountain_fighter_base_long", d, o, r, v, opts);
