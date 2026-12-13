// v1.13.2: builders run synchronously inside one script tick, so a slow builder can trip the
// Bedrock script watchdog (10 s hang on consoles, where scripts run far slower than in Node).
// Times every build's builder per section (warm run) and fails anything over the budget.
import { MockDimension } from "@minecraft/server";
import { compileBuild, worldBounds } from "./scripts/construction_engine.js";
import { runBuilder } from "./scripts/main.js";
import { STRUCTURES } from "./scripts/registry.js";
import { sectionPlan } from "./scripts/sections.js";
const BUDGET = Number(process.env.BUILD_MS ?? 40);
const rows = [];
for (const s of Object.values(STRUCTURES).flat()) {
  const plan = sectionPlan(s);
  const ranges = plan ?? [[0, s.size.z - 1]];
  let worst = 0;
  for (let rep = 0; rep < 2; rep++) for (const zr of ranges) {
    const o = { x: 0, y: 64, z: 0 };
    const b = worldBounds(o, s.size, "south"); b.min.z = zr[0]; b.max.z = zr[1];
    const t = performance.now();
    compileBuild(new MockDimension(), (r) => runBuilder(s.id, r, o, "south", "standard", { zRange: plan ? zr : undefined }), b, true);
    if (rep === 1) worst = Math.max(worst, performance.now() - t);
  }
  rows.push([s.id, worst]);
}
rows.sort((a, b) => b[1] - a[1]);
for (const [id, t] of rows.slice(0, 5)) console.log(`${t > BUDGET ? "FAIL" : "ok  "} ${id.padEnd(36)} ${t.toFixed(1)} ms per section`);
const bad = rows.filter(([, t]) => t > BUDGET);
console.log(bad.length ? `BUILDTIME FAIL (${bad.length} over ${BUDGET} ms)` : `BUILDTIME PASS (worst ${rows[0][1].toFixed(1)} ms, budget ${BUDGET} ms)`);
