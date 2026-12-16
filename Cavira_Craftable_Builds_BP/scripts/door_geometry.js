// ---------------------------------------------------------------------------
// Sliding blast door geometry (v1.13.1), shared by the builders and the live
// door controller. A door definition:
//   { name, z: [innerLayerZ, outerLayerZ], y1, y2, camo,
//     west: { x1, x2, pocket: [a, b] },  // leaf slides west (-x) into the pocket
//     east: { x1, x2, pocket: [a, b] },  // leaf slides east (+x)
//     sensors: [{ x, y, z }],            // redstone lamps: door opens while any is lit
//     zone: [z1, z2] }                   // rows watched for aircraft passing (auto-close)
// All coordinates are local to the build.
// ---------------------------------------------------------------------------

const STRATA = ["minecraft:stone", "minecraft:andesite", "minecraft:stone", "minecraft:tuff", "minecraft:stone", "minecraft:andesite", "minecraft:cobblestone", "minecraft:stone", "minecraft:tuff", "minecraft:andesite"];

const LIGHT = ["minecraft:stone", "minecraft:andesite", "minecraft:cobblestone", "minecraft:stone", "minecraft:andesite", "minecraft:stone_bricks"];
const DARK = ["minecraft:tuff", "minecraft:mossy_cobblestone", "minecraft:cobbled_deepslate", "minecraft:tuff", "minecraft:mossy_stone_bricks", "minecraft:cobblestone"];
const mix = (a, b) => ((((a + 11) * 73856093) ^ ((b + 7) * 19349663)) >>> 0) % 997;

/** Rock face with a mountain-peak silhouette per leaf (moves with the leaf). */
function peaks(L, leaf, j, dy, h) {
  const w = L.x2 - L.x1 + 1, mid = (w - 1) / 2;
  const line = Math.round(h * 0.72 - Math.abs(j - mid) * 1.25);
  const n = mix(j + (leaf === "west" ? 0 : 50), dy);
  if (dy < line - 1) return DARK[n % DARK.length];
  if (dy <= line) return n % 3 ? "minecraft:mossy_cobblestone" : "minecraft:tuff";
  return LIGHT[n % LIGHT.length];
}

// ---- lift doors (v1.13.3) --------------------------------------------------
// { kind: "lift", name, camo, z: [innerZ, outerZ], x1, x2, y0, cols: [rows per x],
//   sensors, zone }. Column x is `cols[x - x1]` blocks tall, standing on y0 when
// shut (so the door can follow an arched opening). Opening lowers every column
// into a pit under the floor until its top block sits flush with the floor
// (y0 - 1), so a fully open door is driven over like the rest of the runway.
const ROCK = ["minecraft:stone", "minecraft:andesite", "minecraft:tuff", "minecraft:cobblestone", "minecraft:stone", "minecraft:mossy_cobblestone", "minecraft:andesite", "minecraft:cobbled_deepslate"];
const liftMax = (d) => Math.max(...d.cols);
const liftRows = (d, x) => (x >= d.x1 && x <= d.x2 ? d.cols[x - d.x1] : 0);

function liftBlock(d, x, rel, t, layer) {
  if (layer === 1 && d.camo) return ROCK[mix(x * 3 + 1, rel) % ROCK.length]; // rock face, moves with the door
  if (rel === t - 1) return x % 2 ? "minecraft:black_concrete" : "minecraft:yellow_concrete";
  if (rel === 0 || x === d.x1 || x === d.x2) return "minecraft:polished_blackstone";
  return rel % 4 === 1 ? "minecraft:polished_deepslate" : "minecraft:iron_block";
}

// ---- aircraft lift platforms (v1.14) -----------------------------------------
// { kind: "platform", name, x1, x2, z1, z2, yTop, yBot, sensors }. Step k puts the
// platform at y = yTop - k (k = 0: up, flush with the upper floor; k = steps:
// down, flush with the lower floor). Iron-bar guard rails stand round the open
// shaft at each level whenever the platform is not there (upper rails at yTop + 1,
// lower rails at yBot + 1, one block outside the platform).
export function platformBlock(d, x, z) {
  const edge = x === d.x1 || x === d.x2 || z === d.z1 || z === d.z2;
  if (edge) return (x + z) % 2 ? "minecraft:black_concrete" : "minecraft:yellow_concrete";
  if ((x - d.x1) % 6 === 0 || (z - d.z1) % 6 === 0) return "minecraft:polished_blackstone";
  return "minecraft:iron_block";
}
/**
 * Stops of a platform, top first: [{ y, name, k }] where y is the platform row
 * at that stop and k its step (yTop - y). Two-stop lifts need no `stops` list.
 */
export function platformStops(d) {
  const list = d.stops ?? [{ y: d.yTop, name: "upper level" }, { y: d.yBot, name: "lower level" }];
  return list.map((s) => ({ ...s, k: d.yTop - s.y }));
}
/** Iron-bar ring cells round a platform. */
export function platformRing(d) {
  const out = [];
  for (let x = d.x1 - 1; x <= d.x2 + 1; x++) out.push([x, d.z1 - 1], [x, d.z2 + 1]);
  for (let z = d.z1; z <= d.z2; z++) out.push([d.x1 - 1, z], [d.x2 + 1, z]);
  return out;
}

/** Bounding box of the door opening (where nothing may stand while it closes). */
export function doorBox(d) {
  if (d.kind === "platform") return { x1: d.x1, x2: d.x2, y1: d.yBot + 1, y2: d.yTop + 16 };
  if (d.kind === "lift") return { x1: d.x1, x2: d.x2, y1: d.y0, y2: d.y0 + liftMax(d) - 1 };
  return { x1: d.west.x1, x2: d.east.x2, y1: d.y1, y2: d.y2 };
}

export const doorSteps = (d) => (d.kind === "platform" ? d.yTop - d.yBot : d.kind === "lift" ? liftMax(d) : Math.max(d.west.x2 - d.west.x1 + 1, d.east.x2 - d.east.x1 + 1));
export const doorSpan = (d) => (d.kind === "lift" ? [d.x1, d.x2] : [d.west.pocket[0], d.east.pocket[1]]);
/** y range the controller scans (lift doors: pit bottom to opening top). */
export const doorRows = (d) => (d.kind === "lift" ? [d.y0 - liftMax(d), d.y0 + liftMax(d) - 1] : [d.y1, d.y2]);

/**
 * Block id of leaf column `j` (0 = west end) at local `y` on `layer`
 * (0 = inner face, 1 = outer face). The pattern only changes at the leading
 * and trailing columns so each sliding step rewrites few blocks.
 */
export function doorLeafBlock(d, leaf, j, y, layer) {
  const L = d[leaf];
  const last = L.x2 - L.x1;
  const leading = leaf === "west" ? j === last : j === 0;
  const trailing = leaf === "west" ? j === 0 : j === last;
  const dy = y - d.y1;
  if (layer === 1 && d.camo === "peaks") return peaks(L, leaf, j, dy, d.y2 - d.y1 + 1);
  if (layer === 1 && d.camo) return STRATA[dy % STRATA.length]; // looks like the mountain from outside
  if (leading) return dy % 2 ? "minecraft:black_concrete" : "minecraft:yellow_concrete";
  if (trailing || dy === 0 || y === d.y2) return "minecraft:polished_blackstone";
  return dy % 3 === 1 ? "minecraft:polished_deepslate" : "minecraft:iron_block";
}

/** Block id (or "air") at local x, y on `layer` when the door is at opening step k (0 = shut). */
export function doorCell(d, x, y, layer, k) {
  if (d.kind === "lift") {
    const t = liftRows(d, x);
    if (!t) return "air";
    const o = Math.min(k, t);
    const rel = y - (d.y0 - o);
    return rel < 0 || rel >= t ? "air" : liftBlock(d, x, rel, t, layer);
  }
  const W = d.west, E = d.east;
  const kw = Math.min(k, W.x2 - W.x1 + 1), ke = Math.min(k, E.x2 - E.x1 + 1);
  const jw = x - W.x1 + kw;
  if (jw >= 0 && jw <= W.x2 - W.x1) return doorLeafBlock(d, "west", jw, y, layer);
  const je = x - E.x1 - ke;
  if (je >= 0 && je <= E.x2 - E.x1) return doorLeafBlock(d, "east", je, y, layer);
  return "air";
}

/** True if (x, y, z) is inside the door slot or its pockets (kept as open space by builders). */
export function inDoorSlot(d, x, y, z) {
  return z >= d.z[0] && z <= d.z[1] && y >= d.y1 && y <= d.y2 && x >= d.west.pocket[0] && x <= d.east.pocket[1];
}

/** Writes a door shut through a kit context. */
export function buildDoorShut(c, d) {
  if (d.kind === "platform") {
    for (let x = d.x1; x <= d.x2; x++) for (let z = d.z1; z <= d.z2; z++) c.set(x, d.yTop, z, c.P(platformBlock(d, x, z)));
    for (const st of platformStops(d).slice(1)) for (const [x, z] of platformRing(d)) c.set(x, st.y + 1, z, c.P("minecraft:iron_bars"));
    return;
  }
  if (d.kind === "lift") {
    for (let x = d.x1; x <= d.x2; x++) for (let li = 0; li < 2; li++) {
      const t = liftRows(d, x);
      for (let rel = 0; rel < t; rel++) c.set(x, d.y0 + rel, d.z[li], c.P(liftBlock(d, x, rel, t, li)));
    }
    return;
  }
  const [a, b] = doorSpan(d);
  for (let y = d.y1; y <= d.y2; y++) for (let li = 0; li < 2; li++) for (let x = a; x <= b; x++) {
    const id = doorCell(d, x, y, li, 0);
    c.set(x, y, d.z[li], id === "air" ? c.B.air : c.P(id));
  }
}
