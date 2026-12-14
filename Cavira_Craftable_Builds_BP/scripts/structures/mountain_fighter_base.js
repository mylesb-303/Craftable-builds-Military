import { kit } from "../kit.js";
import { furnishRoom } from "../interiors.js";
import { asphalt, shoulder, blastPad, FONT, normaliseDesignator } from "./airfield.js";
import { reciprocalDesignator } from "./full_runways.js";
import { buildDoorShut } from "../door_geometry.js";

// ---------------------------------------------------------------------------
// Hidden Mountain Fighter Base (v1.13.3) — one build, dug into a mountain,
// rounded like the hardened aircraft shelter so it is easy to cover.
//
//   [control | ready room | armoury]
//   [B1][B2]  (turntable)  [B3][B4]     back hangars (barrel vaults) round a domed hub
//        glass VIEWING BRIDGE           spans the tall vault where the hub meets the runway
//   ===== arched runway tunnel =====    31 wide, 16 high, ribbed like a hardened shelter
//   A1-A4 | runway | A5-A8              cross-vaulted side hangars on both sides
//        MOUNTAIN DOOR                  arched door that sinks into a pit under the floor
//        rock portal                    rough rock recess, no lights or paint outside
//
// Excavation mode: only the vaults and their 2-block lining are dug.
// ---------------------------------------------------------------------------

const DOOR_H = 16;        // tunnel / door height at the centre
const WALK = DOOR_H + 4;  // floor row; the door pit sits below it
const SY = WALK - 1;      // floor surface
const CX = 52;
const W = 105;
const HZ = 37, R = 24;    // hub centre and radius
const HALL_A = 15.5;      // runway tunnel half-width (31 wide inside)
const PAVED = 13;         // paved runway half-width (27); shoulders out to ±15
const VAULT = { a: 18.5, h: 22, z1: HZ, z2: 78, blend: 8 }; // tall vault over the bridge
const PORTAL = { a: 17.5, h: 18 };
const BAY_H = 12;         // bay vault height at the centre
const BACK_BAYS = [       // [x1, x2, centre z, label] — vault across z, 23 wide
  [2, 44, 24, "B1"], [2, 44, 50, "B2"], [60, 102, 24, "B3"], [60, 102, 50, "B4"]
];
const ROOMS = [
  { x1: 36, x2: 47, door: 40, type: "control" },
  { x1: 50, x2: 58, door: 53, type: "briefing" },
  { x1: 61, x2: 68, door: 64, type: "armoury" }
];
const ROOM_Z1 = 3, ROOM_Z2 = 10, ROOM_TOP = WALK + 4;
const BD = WALK + 11;     // bridge deck: 11 rows clear underneath for taxiing jets
const BZ1 = 62, BZ2 = 67; // bridge rows, BZ2 is the glass front
const RZ1 = 68;           // runway starts in front of the bridge
const SIDE_Z0 = 92;       // first A hangar starts here

const GLYPHS = {
  ...FONT,
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"]
};

export const BASE_RUNWAY = { mountain_fighter_base: 160, mountain_fighter_base_long: 240 };

/** Rows of an elliptical arch of half-width a and height h at offset dx (0 = solid). */
const arch = (dx, a, h) => Math.floor(h * Math.sqrt(Math.max(0, 1 - (dx / (a + 0.5)) ** 2)));
const hallRows = (dx) => arch(dx, HALL_A, DOOR_H);

/** Geometry for a base whose runway (bridge to door) is rl blocks long. */
export function baseLayout(rl) {
  const OZ = RZ1 + rl;               // door layers OZ (inside) and OZ + 1 (rock face outside)
  const D = OZ + 6;                  // 4-row rock portal in front of the door
  const size = { x: W, y: WALK + VAULT.h + 3, z: D };
  // side hangars on both sides of the runway: A1-A4 west, A5-A8 east
  const sideBays = [0, 1, 2, 3].flatMap((i) => [
    [6, CX - 6, SIDE_Z0 + 11 + i * 26, `A${i + 1}`],
    [CX + 6, W - 7, SIDE_Z0 + 11 + i * 26, `A${i + 5}`]
  ]);
  const cols = [];
  for (let x = CX - 15; x <= CX + 15; x++) cols.push(hallRows(x - CX));
  const doors = [{
    kind: "lift", name: "Mountain door", camo: true, z: [OZ, OZ + 1], x1: CX - 15, x2: CX + 15, y0: WALK, cols,
    sensors: [
      { x: CX - 13, y: SY, z: OZ - 4 },     // inside the tunnel
      { x: CX - 15, y: SY, z: D - 2 },      // outside, at the side of the rock portal
      { x: 42, y: WALK, z: 6 },             // control room
      { x: CX, y: BD + 1, z: BZ1 + 1 }      // viewing bridge
    ],
    zone: [OZ - 14, D - 1]
  }];
  const envelope = [
    { x1: CX - 10, x2: CX + 10, y1: WALK, y2: WALK + 10, z1: RZ1 + 12, z2: OZ - 1 },
    { x1: CX - 10, x2: CX + 10, y1: WALK, y2: WALK + 8, z1: HZ + 11, z2: RZ1 + 11 },
    ...BACK_BAYS.map(([x1, x2, bc]) => ({ x1: x1 + 3, x2: x2 - 3, y1: WALK, y2: WALK + 6, z1: bc - 9, z2: bc + 9 })),
    ...sideBays.map(([x1, x2, bc]) => (x1 < CX
      ? { x1: x1 + 3, x2, y1: WALK, y2: WALK + 6, z1: bc - 9, z2: bc + 9 }
      : { x1, x2: x2 - 3, y1: WALK, y2: WALK + 6, z1: bc - 9, z2: bc + 9 }))
  ];
  return { rl, OZ, D, size, doors, envelope, sideBays };
}

export const BASE_SIZES = Object.fromEntries(Object.entries(BASE_RUNWAY).map(([id, rl]) => [id, baseLayout(rl).size]));
export const BASE_DOORS = Object.fromEntries(Object.entries(BASE_RUNWAY).map(([id, rl]) => [id, baseLayout(rl).doors]));
export const BASE_ENVELOPES = Object.fromEntries(Object.entries(BASE_RUNWAY).map(([id, rl]) => [id, baseLayout(rl).envelope]));
export const BASE_FOUNDATION = WALK;

const hubRows = (d) => arch(d, R, DOOR_H);
const bayRows = (dz) => arch(dz, 11, BAY_H);

/** Tunnel cross-section (half-width, height) at row z. */
function tunnelProfile(L, z) {
  if (z >= L.OZ + 2) return PORTAL;
  if (z >= VAULT.z1 && z <= VAULT.z2) return VAULT;
  if (z > VAULT.z2 && z <= VAULT.z2 + VAULT.blend) {
    const t = (z - VAULT.z2) / VAULT.blend;
    return { a: VAULT.a + (HALL_A - VAULT.a) * t, h: Math.round(VAULT.h + (DOOR_H - VAULT.h) * t) };
  }
  return { a: HALL_A, h: DOOR_H };
}

/**
 * Height map: the number of hollow rows standing on the floor in column (x, z)
 * (0 = solid rock). Every hollow is a column from the floor up, so the shell is
 * cheap to build on consoles (see v1.13.2).
 */
function rowsAt(L, x, z) {
  let n = 0;
  if (z >= HZ && z <= L.D - 1) { const p = tunnelProfile(L, z); n = Math.max(n, arch(x - CX, p.a, p.h)); }
  const d = Math.hypot(x - CX, z - HZ);
  if (d <= R + 0.5) n = Math.max(n, hubRows(d));
  for (const [x1, x2, bc] of BACK_BAYS) if (x >= x1 && x <= x2 && Math.abs(z - bc) <= 11) n = Math.max(n, bayRows(z - bc));
  for (const [x1, x2, bc] of L.sideBays) if (x >= x1 && x <= x2 && Math.abs(z - bc) <= 11) n = Math.max(n, bayRows(z - bc));
  if (z >= ROOM_Z1 && z <= ROOM_Z2 && ROOMS.some((r) => x >= r.x1 && x <= r.x2)) n = Math.max(n, ROOM_TOP - WALK + 1);
  if (z > ROOM_Z2 && z <= HZ - R + 8 && ROOMS.some((r) => x >= r.door && x <= r.door + 1)) n = Math.max(n, 3);
  return n;
}

export function buildMountainFighterBase(id, dimension, origin, rotation, variantId, options = {}) {
  const L = baseLayout(BASE_RUNWAY[id]);
  const { size, OZ, D } = L;
  const door = L.doors[0];
  const c = kit(dimension, origin, rotation, size, variantId);
  const B = c.B;
  const H = size.y;
  const [zr1, zr2] = options.zRange ?? [0, D - 1];
  const warm = c.P("minecraft:ochre_froglight");
  const rock = ["minecraft:stone", "minecraft:andesite", "minecraft:tuff", "minecraft:cobblestone", "minecraft:mossy_cobblestone", "minecraft:cobbled_deepslate", "minecraft:stone"].map((i) => c.P(i));
  const rockAt = (x, y, z) => rock[(((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) >>> 0) % rock.length];

  // ---- 1) shell: height map, then 3×3 / 5×5 max filters give the 2-block lining
  const z0 = Math.max(0, zr1 - 2), z1 = Math.min(D - 1, zr2 + 2), DZ = z1 - z0 + 1;
  const N = new Int16Array(W * DZ);
  for (let z = z0; z <= z1; z++) for (let x = 0; x < W; x++) N[(z - z0) * W + x] = rowsAt(L, x, z);
  const maxF = (src, r) => {
    const out = new Int16Array(W * DZ);
    for (let z = 0; z < DZ; z++) for (let x = 0; x < W; x++) {
      let m = 0;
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
  const M1 = maxF(N, 1), M2 = maxF(N, 2);
  const bricks = c.P("minecraft:stone_bricks"), deep = c.P("minecraft:deepslate"), rib = c.P("minecraft:polished_blackstone_bricks");
  for (let z = Math.max(z0, zr1); z <= Math.min(z1, zr2); z++) for (let x = 0; x < W; x++) {
    const k = (z - z0) * W + x, n = N[k], m1 = M1[k], m2 = M2[k];
    if (!m2) continue; // solid mountain: untouched
    const portal = z >= OZ + 2;
    const ribRow = Math.abs(x - CX) <= 18 && z >= RZ1 && z < OZ && z % 8 === 0;
    for (let y = SY - 1; y <= WALK + m2 + 1 && y < H; y++) {
      if (n && y >= WALK && y < WALK + n) { c.set(x, y, z, B.air); continue; }
      if (n && y === SY) {
        if (portal) c.set(x, y, z, (x * 7 + z * 5) % 6 === 0 ? c.P("minecraft:moss_block") : rockAt(x, y, z));
        else if (z >= RZ1 && z < OZ + 2 && Math.abs(x - CX) <= 15) c.set(x, y, z, Math.abs(x - CX) > PAVED ? shoulder(c, x, z) : asphalt(c, x, z));
        else c.set(x, y, z, B.smooth);
        continue;
      }
      const near = m1 && y >= WALK - 1 && y <= WALK + m1;
      if (portal) c.set(x, y, z, rockAt(x, y, z));
      else if (near) c.set(x, y, z, ribRow ? rib : y <= WALK + 1 ? B.tile : bricks);
      else c.set(x, y, z, y === SY - 1 ? B.concrete : deep);
    }
  }

  // ---- 2) door pit: an arched slot under the floor the door sinks into ----------
  if (zr1 <= OZ + 3 && zr2 >= OZ - 2) {
    for (let x = door.x1 - 2; x <= door.x2 + 2; x++) for (let z = OZ - 2; z <= OZ + 3; z++) {
      const t = x >= door.x1 && x <= door.x2 ? door.cols[x - door.x1] : 0;
      for (let y = WALK - DOOR_H - 2; y <= SY; y++) {
        const inPit = t && (z === OZ || z === OZ + 1) && y >= WALK - t;
        if (inPit) c.set(x, y, z, B.air);
        else if (y < SY) c.set(x, y, z, B.concrete);
      }
    }
  }

  // ---- 3) runway markings (fighter runway style, takeoff toward the door) ----------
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

  // ---- 4) tunnel lighting: apex and haunch lights between the ribs -----------------
  for (let z = RZ1 + 4; z < OZ - 2; z += 8) if (z > VAULT.z2 + VAULT.blend) for (const dx of [-9, 0, 9]) c.set(CX + dx, WALK + hallRows(dx), z, warm);

  // ---- 5) hangars --------------------------------------------------------------
  const line = (ax, az, bx, bz, skipHub = true) => {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) * 2);
    for (let i = 0; i <= n; i++) {
      const x = Math.round(ax + ((bx - ax) * i) / n), z = Math.round(az + ((bz - az) * i) / n);
      if (skipHub && Math.hypot(x - CX, z - HZ) < 10) continue;
      c.set(x, SY, z, (i % 16) === 8 ? B.sea : B.yellow);
    }
  };
  const floorText = (text, xNear, z, block, west) => { // reads from the runway, looking into the bay
    const sx = west ? -1 : 1; // the top of each glyph is the far side
    let col0 = 0;
    for (const ch of text) {
      const g = GLYPHS[ch];
      if (g) for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
        if (g[r][col] !== "1") continue;
        for (let s = 0; s < 2; s++) c.set(xNear + sx * ((6 - r) * 2 + s), SY, z - sx * (6 - (col0 + col)), block);
      }
      col0 += 7;
    }
  };
  const wallText = (text, x, zStart, zDir, yTop, block) => {
    let col0 = 0;
    for (const ch of text) {
      const g = GLYPHS[ch];
      if (g) for (let r = 0; r < 7; r++) for (let col = 0; col < 5; col++) {
        if (g[r][col] !== "1") continue;
        c.set(x, yTop - r, zStart + zDir * (col0 + col), block);
      }
      col0 += 6;
    }
  };
  const fitBay = ([bx1, bx2, bc, label], west) => {
    const stopX = west ? bx1 + 5 : bx2 - 5;
    for (let z = bc - 3; z <= bc + 3; z++) c.set(stopX, SY, z, B.white);
    const backX = west ? bx1 - 1 : bx2 + 1;
    for (const z of [bc - 8, bc - 7, bc + 7, bc + 8]) for (const y of [WALK, WALK + 1]) c.set(backX, y, z, c.barrel(west ? "east" : "west"));
    for (const z of [bc - 10, bc + 10]) for (let k = 0; k < 3; k++) c.set(west ? bx1 + k : bx2 - k, WALK, z, k === 1 ? B.greenTerracotta : B.barrel);
    // yellow gantry rails under the vault, ceiling lights along the crown
    for (const gx of [bx1 + 9, bx1 + 21]) for (let z = bc - 5; z <= bc + 5; z++) c.set(gx, WALK + bayRows(z - bc) - 1, z, B.yellow);
    for (let x = bx1 + 3; x <= bx2 - 2; x += 6) if (Math.hypot(x - CX, bc - HZ) > R) c.set(x, WALK + BAY_H, bc, B.sea);
    for (const dz of [-8, 8]) for (const x of [bx1 + 8, bx1 + 18, bx1 + 28]) c.set(x, SY, bc + dz, B.sea);
    wallText(label, backX, west ? bc + 5 : bc - 5, west ? -1 : 1, WALK + 9, B.white);
    return stopX;
  };
  for (const b of BACK_BAYS) {
    const west = b[0] < CX;
    const stopX = fitBay(b, west);
    line(stopX, b[2], west ? CX - 22 : CX + 22, b[2]);
    line(west ? CX - 22 : CX + 22, b[2], CX, HZ);
  }
  for (const b of L.sideBays) {
    const west = b[0] < CX, sx = west ? -1 : 1;
    const stopX = fitBay(b, west);
    line(stopX, b[2], CX + sx * (PAVED + 1), b[2], false);
    line(CX + sx * (PAVED + 1), b[2], CX + sx * 12, b[2] + 6, false);
    floorText(b[3], CX + sx * 17, b[2], B.yellow, west);
  }

  // hub: turntable, turning circle, taxi line under the bridge onto the runway, dome lights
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
  for (const [r, step] of [[6, 60], [15, 30]]) for (let a = 0; a < 360; a += step) {
    const t = (a * Math.PI) / 180, x = Math.round(CX + Math.cos(t) * r), z = Math.round(HZ + Math.sin(t) * r);
    c.set(x, WALK + rowsAt(L, x, z), z, B.sea);
  }

  // ---- 6) glass viewing bridge across the tall vault ------------------------------
  const glass = c.P("minecraft:glass");
  for (let x = CX - 18; x <= CX + 18; x++) {
    const top = WALK + arch(x - CX, VAULT.a, VAULT.h) - 1;
    if (top <= BD) continue;
    for (let z = BZ1; z <= BZ2; z++) c.set(x, BD, z, z >= BZ2 - 1 ? glass : (x % 6 === 4 && z === BZ1 + 2) ? B.sea : B.andesite);
    const gap = Math.abs(Math.abs(x - CX) - 12.5) < 1;
    for (let y = BD + 1; y <= top; y++) if (!(gap && y <= BD + 3)) c.set(x, y, BZ2, glass);
  }
  for (let x = CX - 10; x <= CX + 10; x += 3) {
    if (Math.abs(x - CX) < 2) continue; // door console
    c.set(x, BD + 1, BZ2 - 2, B.blackstone); c.set(x, BD + 2, BZ2 - 2, B.daylight);
    c.chair(x, BD + 1, BZ2 - 3, "south");
  }
  for (const x of [CX - 8, CX, CX + 8]) c.set(x, WALK + arch(x - CX, VAULT.a, VAULT.h), BZ1 + 2, warm);
  // 2-wide stairs up each side from the tunnel floor to the bridge
  for (const sx of [CX - 13, CX + 12]) for (let i = 0; i <= 11; i++) for (const x of [sx, sx + 1]) {
    const z = BZ2 + 1 + (11 - i);
    c.set(x, WALK + i, z, c.stairs("minecraft:polished_deepslate_stairs", "north"));
    if (i > 0) c.fill(x, WALK, z, x, WALK + i - 1, z, B.tile);
  }
  for (let i = 1; i <= 11; i++) { const z = BZ2 + 1 + (11 - i); c.set(CX - 11, WALK + i + 1, z, B.rail); c.set(CX + 11, WALK + i + 1, z, B.rail); }

  // ---- 7) mountain door (built shut), hazard arch inside, red lights, controls -----
  buildDoorShut(c, door);
  for (const z of [OZ - 2, OZ - 1]) for (let x = CX - 17; x <= CX + 17; x++) c.set(x, WALK + hallRows(x - CX), z, (x + z) % 2 ? B.yellow : B.black);
  for (const dx of [-12, 12]) c.set(CX + dx, WALK + hallRows(dx), OZ - 4, c.P("minecraft:redstone_block"));
  const lever = c.P("minecraft:lever", { lever_direction: "up_north_south", open_bit: false }, "minecraft:lever");
  for (const s of door.sensors) {
    c.set(s.x, s.y, s.z, B.lamp);
    c.set(s.x, s.y + 1, s.z, lever);
    if (s.y === SY) c.set(s.x, SY - 1, s.z, B.concrete);
  }
  c.set(CX, BD + 1, BZ1, c.P("minecraft:lime_concrete"));
  // rough rock lip hanging inside the portal arch, so its edge reads as natural rock
  for (let x = CX - 17; x <= CX + 17; x++) for (const z of [D - 1, D - 2]) {
    const top = WALK + arch(x - CX, PORTAL.a, PORTAL.h) - 1;
    const drop = ((x * 31 + z * 17) >>> 0) % 3;
    for (let y = top - drop + 1; y <= top; y++) if (y > WALK + DOOR_H - 3 || Math.abs(x - CX) > 14) c.set(x, y, z, rockAt(x, y, z));
  }

  // ---- 8) rear rooms --------------------------------------------------------------
  for (const r of ROOMS) {
    if (r.type === "control") {
      for (let x = r.x1; x <= r.x2; x++) for (let y = WALK + 1; y <= WALK + 3; y++) c.set(x, y, ROOM_Z1 - 1, (x + y) % 3 ? B.cyanGlass : B.sea);
      for (const x of [r.x1 + 1, r.x1 + 2, r.x2 - 2, r.x2 - 1]) {
        c.set(x, WALK, ROOM_Z1, B.blackstone);
        c.set(x, WALK + 1, ROOM_Z1, B.daylight);
        c.chair(x, WALK, ROOM_Z1 + 1, "north");
      }
      c.set(42, WALK, 5, c.P("minecraft:lime_concrete")); c.set(42, WALK + 1, 5, c.P("minecraft:lime_concrete"));
      for (let x = r.x1 + 1; x <= r.x2 - 1; x += 3) for (const z of [5, 9]) c.set(x, ROOM_TOP + 1, z, B.sea);
      c.set(r.x2, WALK, ROOM_Z2, c.barrel("north"));
    } else {
      furnishRoom(c, { x1: r.x1, z1: ROOM_Z1, x2: r.x2, z2: ROOM_Z2, walk: WALK, h: ROOM_TOP - WALK + 1, type: r.type, door: "south", doorU: r.door - r.x1 });
    }
  }
}

export const buildMountainFighterBaseStd = (d, o, r, v, opts) => buildMountainFighterBase("mountain_fighter_base", d, o, r, v, opts);
export const buildMountainFighterBaseLong = (d, o, r, v, opts) => buildMountainFighterBase("mountain_fighter_base_long", d, o, r, v, opts);
