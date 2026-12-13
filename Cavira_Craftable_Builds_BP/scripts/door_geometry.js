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

export const doorSteps = (d) => Math.max(d.west.x2 - d.west.x1 + 1, d.east.x2 - d.east.x1 + 1);
export const doorSpan = (d) => [d.west.pocket[0], d.east.pocket[1]];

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
  const [a, b] = doorSpan(d);
  for (let y = d.y1; y <= d.y2; y++) for (let li = 0; li < 2; li++) for (let x = a; x <= b; x++) {
    const id = doorCell(d, x, y, li, 0);
    c.set(x, y, d.z[li], id === "air" ? c.B.air : c.P(id));
  }
}
