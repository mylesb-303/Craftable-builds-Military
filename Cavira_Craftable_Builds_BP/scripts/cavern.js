// ---------------------------------------------------------------------------
// Multi-level excavation (v1.14). A build is a list of hollow "layers"; each
// layer is a set of vertical columns: column (x, z) is hollow from its floor
// row F up N rows (air at y = F .. F + N - 1, floor block at F - 1). Floors may
// vary per column, so ramps and stairs are layers too, and layers may sit at
// any depth (a deep bunker, an underground hangar level, a lift shaft).
//
// Each layer gets a 2-block lining, worked out with 2D min/max filters over
// its columns, never a full 3D grid (the v1.13.1 3D mask tripped the script
// watchdog on consoles). Lining never overwrites another layer's hollow.
//
//   layer = { x1, x2, z1, z2,              bounding box (local)
//             floor: (x, z) => F,          floor row (first hollow row)
//             rows:  (x, z) => N }         hollow height (0 = solid)
//   material(x, y, z, kind, layerIndex) -> permutation | null
//     kind: "floor" | "inner" (within 1 block) | "outer" (2nd block)
//           | "shell" (3rd block, only with shell: 3 — v1.15 bunkers put the
//             obsidian core in the 2nd block and close it in with a 3rd)
// Only rows z1w..z2w are written (build sections), with a 2-row margin read.
// ---------------------------------------------------------------------------

const NONE = -32768;

export function carve(c, { W, D, H, zRange, layers, material, shell = 2 }) {
  const [zw1, zw2] = zRange ?? [0, D - 1];
  const air = c.B.air;
  const L = [];
  for (const layer of layers) {
    const bx1 = Math.max(0, layer.x1 - shell), bx2 = Math.min(W - 1, layer.x2 + shell);
    const bz1 = Math.max(0, layer.z1 - shell, zw1 - 4), bz2 = Math.min(D - 1, layer.z2 + shell, zw2 + 4);
    if (bx1 > bx2 || bz1 > bz2) { L.push(null); continue; }
    const bw = bx2 - bx1 + 1, bd = bz2 - bz1 + 1;
    const F = new Int16Array(bw * bd), N = new Int16Array(bw * bd);
    const fl = typeof layer.floor === "function" ? layer.floor : () => layer.floor;
    let any = false;
    for (let z = Math.max(bz1, layer.z1); z <= Math.min(bz2, layer.z2); z++) for (let x = Math.max(bx1, layer.x1); x <= Math.min(bx2, layer.x2); x++) {
      const n = layer.rows(x, z);
      if (n > 0) { const k = (z - bz1) * bw + x - bx1; N[k] = n; F[k] = fl(x, z); any = true; }
    }
    if (!any) { L.push(null); continue; }
    const filt = (r) => {
      const top = new Int16Array(bw * bd).fill(NONE), bot = new Int16Array(bw * bd).fill(32767);
      for (let z = 0; z < bd; z++) for (let x = 0; x < bw; x++) {
        let t = NONE, b = 32767;
        for (let dz = -r; dz <= r; dz++) {
          const zz = z + dz;
          if (zz < 0 || zz >= bd) continue;
          for (let dx = -r; dx <= r; dx++) {
            const xx = x + dx;
            if (xx < 0 || xx >= bw) continue;
            const k = zz * bw + xx;
            if (!N[k]) continue;
            const tt = F[k] + N[k];
            if (tt > t) t = tt;
            if (F[k] < b) b = F[k];
          }
        }
        top[z * bw + x] = t; bot[z * bw + x] = b;
      }
      return [top, bot];
    };
    const [T1, B1] = filt(1), [T2, B2] = filt(2);
    const [T3, B3] = shell >= 3 ? filt(3) : [T2, B2];
    L.push({ bx1, bz1, bw, bd, F, N, T1, B1, T2, B2, T3, B3 });
  }

  const hollow = (x, y, z) => {
    for (const l of L) {
      if (!l) continue;
      const lx = x - l.bx1, lz = z - l.bz1;
      if (lx < 0 || lz < 0 || lx >= l.bw || lz >= l.bd) continue;
      const k = lz * l.bw + lx, n = l.N[k];
      if (n && y >= l.F[k] && y < l.F[k] + n) return true;
    }
    return false;
  };

  // 1) linings (never into any layer's hollow). Where two layers' linings overlap the
  //    more inward kind wins (floor > inner > outer > shell), so a thin wall between
  //    two rooms keeps its finish on both faces whatever order the layers come in.
  const RANK = { floor: 1, inner: 2, outer: 3, shell: 4 };
  const zw0 = Math.max(0, zw1), span = Math.max(0, Math.min(D - 1, zw2) - zw0 + 1);
  const best = new Uint8Array(W * H * span);
  L.forEach((l, li) => {
    if (!l) return;
    for (let lz = 0; lz < l.bd; lz++) {
      const z = lz + l.bz1;
      if (z < zw1 || z > zw2) continue;
      for (let lx = 0; lx < l.bw; lx++) {
        const k = lz * l.bw + lx;
        const t2 = l.T2[k], t3 = l.T3[k];
        if (t3 === NONE) continue;
        const x = lx + l.bx1;
        const own = l.N[k], f = l.F[k], t1 = l.T1[k], b1 = l.B1[k], b2 = l.B2[k];
        const lo = shell >= 3 ? l.B3[k] - 3 : b2 - 2, hi = shell >= 3 ? t3 + 2 : t2 + 1;
        for (let y = Math.max(0, lo); y <= hi && y < H; y++) {
          if (hollow(x, y, z)) continue;
          const kind = own && y === f - 1 ? "floor" : t1 !== NONE && y >= b1 - 1 && y <= t1 ? "inner"
            : shell < 3 || (t2 !== NONE && y >= b2 - 2 && y <= t2 + 1) ? "outer" : "shell";
          const bi = ((z - zw0) * H + y) * W + x, rk = RANK[kind];
          if (best[bi] && best[bi] < rk) continue;
          const p = material(x, y, z, kind, li);
          if (p) { c.set(x, y, z, p); best[bi] = rk; }
        }
      }
    }
  });
  // 2) hollows
  for (const l of L) {
    if (!l) continue;
    for (let lz = 0; lz < l.bd; lz++) {
      const z = lz + l.bz1;
      if (z < zw1 || z > zw2) continue;
      for (let lx = 0; lx < l.bw; lx++) {
        const k = lz * l.bw + lx, n = l.N[k];
        if (!n) continue;
        const x = lx + l.bx1;
        for (let y = l.F[k]; y < l.F[k] + n && y < H; y++) c.set(x, y, z, air);
      }
    }
  }
  return { hollow };
}

/** Rows of an elliptical arch of half-width a and height h at offset d (0 = solid). */
export const arch = (d, a, h) => Math.floor(h * Math.sqrt(Math.max(0, 1 - (d / (a + 0.5)) ** 2)));
