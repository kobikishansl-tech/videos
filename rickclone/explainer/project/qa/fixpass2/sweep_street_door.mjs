// Street + door sweep v2 — tgt y free, margin >= 15 px.
import * as THREE from 'three';
const W = 1080, H = 1920, AR = W / H;
const SAFE = { x0: 0.08 * W, x1: (1 - 0.08) * W, y0: 0.12 * H, y1: (1 - 0.20) * H };
const GLYPH_TOP = 1245, M = 15;
const cam = new THREE.PerspectiveCamera(44, AR, 0.1, 100);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function boxFor(headPos, r, tgt, pos, fov) {
  cam.fov = fov; cam.position.copy(pos);
  cam.lookAt(tgt); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  const c = headPos.clone().project(cam);
  if (c.z > 1 || c.z < -1) return null;
  const cx = (c.x * 0.5 + 0.5) * W, cy = (0.5 - c.y * 0.5) * H;
  const dist = cam.position.distanceTo(headPos);
  const rp = (r / (dist * Math.tan((fov * Math.PI) / 360))) * (H / 2) * 1.15;
  return [cx - rp, cy - rp, cx + rp, cy + rp];
}
const DOC_CY = 0.6665 * 1.55, DOC_R = 0.146 * 1.55;
const eio = k => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, k)));
const bad = b => !b || b[0] < SAFE.x0 + M || b[2] > SAFE.x1 - M || b[1] < SAFE.y0 + M || b[3] > SAFE.y1 - M || b[3] > GLYPH_TOP - M;

console.log('--- STREET v2 ---');
{
  const times = []; for (let t = 4.62; t <= 5.399; t += 1 / 30) times.push(t);
  const good = [];
  for (let wf = -0.4; wf <= 2.0; wf += 0.2)
    for (let tx = 1.8; tx <= 2.61; tx += 0.1)
      for (let ty = 0.9; ty <= 1.351; ty += 0.05) {
        let ok = true;
        for (const t of times) {
          const k2 = eio((t - 3.58) / 1.82);
          const pos = V(0.2, 2.0, 8.2).lerp(V(-0.4, 1.85, 7.2), k2);
          const kw = eio((t - 4.62) / 0.58);
          const p = V(wf + (2.0 - wf) * kw, 0, 2.2 - 1.8 * kw);
          if (bad(boxFor(V(p.x, DOC_CY, p.z), DOC_R, V(tx, ty, -1.9), pos, 44))) { ok = false; break; }
        }
        if (ok) good.push({ walkFrom: +wf.toFixed(1), tgtX: +tx.toFixed(1), tgtY: +ty.toFixed(2) });
      }
  good.sort((a, b) => Math.abs(a.tgtY - 1.3) + Math.abs(a.tgtX - 2.4) + Math.abs(a.walkFrom + 1.6) * 0.3
    - (Math.abs(b.tgtY - 1.3) + Math.abs(b.tgtX - 2.4) + Math.abs(b.walkFrom + 1.6) * 0.3));
  console.log('good:', good.slice(0, 10), 'count', good.length);
}
console.log('--- DOOR v2 (margin 15) ---');
{
  const times = []; for (let t = 5.4; t <= 8.769; t += 1 / 30) times.push(t);
  const good = [];
  for (const amt of [0.4, 0.5, 0.6])
    for (let tx = 1.85; tx <= 2.151; tx += 0.05)
      for (let ty = 0.85; ty <= 1.101; ty += 0.05) {
        let ok = true;
        for (const t of times) {
          const whip = (1 - (1 - Math.pow(1 - Math.min(1, (t - 5.4) / 0.17), 3))) * amt;
          const k = eio((t - 5.4) / 3.37);
          if (bad(boxFor(V(2.0, DOC_CY, 0.3), DOC_R, V(tx + whip, ty, 0.3), V(4.6, 1.55, 1.6), 40 - 4 * k))) { ok = false; break; }
        }
        if (ok) good.push({ whip: amt, tgtX: +tx.toFixed(2), tgtY: +ty.toFixed(2) });
      }
  good.sort((a, b) => b.whip - a.whip || Math.abs(a.tgtY - 1.25) - Math.abs(b.tgtY - 1.25));
  console.log('good:', good.slice(0, 8), 'count', good.length);
  if (good.length) {
    const g = good[0];
    for (const t of [5.4, 5.45, 5.6, 6.7, 7.7, 8.76]) {
      const whip = (1 - (1 - Math.pow(1 - Math.min(1, (t - 5.4) / 0.17), 3))) * g.whip;
      const k = eio((t - 5.4) / 3.37);
      const b = boxFor(V(2.0, DOC_CY, 0.3), DOC_R, V(g.tgtX + whip, g.tgtY, 0.3), V(4.6, 1.55, 1.6), 40 - 4 * k);
      console.log(`t=${t} doc=[${b.map(v => Math.round(v))}]`);
    }
  }
}
