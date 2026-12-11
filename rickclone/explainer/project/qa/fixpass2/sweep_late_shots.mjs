// Sweep v2 (corrected rig 1.908): family / follow-P4 / gag2.
import * as THREE from 'three';
const W = 1080, H = 1920, AR = W / H;
const SAFE = { x0: 0.08 * W, x1: (1 - 0.08) * W, y0: 0.12 * H, y1: (1 - 0.20) * H };
const GLYPH_TOP = 1245, M = 15;
const cam = new THREE.PerspectiveCamera(50, AR, 0.1, 100);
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
const CY = 0.6665 * 1.908, R = 0.146 * 1.908;
const eio = k => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, k)));
const okB = (b, safe) => b === null ? true : (b[0] >= (safe ? SAFE.x0 : 15) + M && b[2] <= (safe ? SAFE.x1 : W - 15) - M && b[1] >= (safe ? SAFE.y0 : 10) + M && b[3] <= (safe ? SAFE.y1 : SAFE.y1) - M && b[3] < GLYPH_TOP - M);
const times = (a, b) => { const r = []; for (let t = a; t < b - 1e-4; t += 1 / 30) r.push(t); return r; };

console.log('--- FAMILY v2 ---');
{
  const good = [];
  const cams = [
    { a: V(-0.1, 1.5, -12.6), b: V(-0.9, 1.38, -13.2) },
    { a: V(0.6, 1.6, -11.7), b: V(-0.1, 1.5, -12.4) },
    { a: V(0.9, 1.65, -11.4), b: V(0.1, 1.52, -12.1) },
  ];
  const moms = [V(-2.2, 0, -12.0), V(-2.5, 0, -12.2)];
  const docs = [V(-1.2, 0, -12.6), V(-1.7, 0, -12.9), V(-2.9, 0, -12.9), V(-3.1, 0, -12.5), V(-2.4, 0, -13.1), V(-3.3, 0, -13.1)];
  for (const C of cams) for (const mom of moms) for (const doc of docs)
    for (const tx of [-2.0, -2.3, -2.6]) for (const ty of [1.15, 1.0, 0.9]) {
      let ok = true;
      for (const t of times(15.14, 19.15)) {
        const k = eio((t - 15.14) / 4.01);
        const pos = C.a.clone().lerp(C.b, k);
        const tgt = V(tx, ty, -12.1);
        if (!okB(boxFor(V(mom.x, CY, mom.z), R, tgt, pos, 42 - 4 * k), false) ||
            !okB(boxFor(V(doc.x, CY, doc.z), R, tgt, pos, 42 - 4 * k), true)) { ok = false; break; }
      }
      if (ok) good.push({ cam: [C.a.toArray(), C.b.toArray()].map(v => v.map(n => +n.toFixed(1))).join('->'), mom: [mom.x, mom.z], doc: [doc.x, doc.z], tgt: [tx, ty] });
    }
  console.log('good count', good.length);
  for (const g of good.slice(0, 6)) console.log(' ', JSON.stringify(g));
}

console.log('--- FOLLOW P4 (doctor by green wall, early exit) ---');
{
  const KEYS = [
    { u: 0.0, pos: V(2.1, 1.5, -9.2), tgt: V(0.0, 1.4, -8.3) },
    { u: 0.3, pos: V(3.6, 1.5, -10.4), tgt: V(4.3, 1.5, -10.95) },
    { u: 0.55, pos: V(6.5, 1.5, -11.2), tgt: V(11.5, 1.4, -11.2) },
    { u: 0.78, pos: V(11.5, 1.5, -11.2), tgt: V(15.5, 1.3, -11.2) },
    { u: 0.9, pos: V(14.1, 1.5, -11.2), tgt: V(17.0, 1.0, -10.3) },
    { u: 1.0, pos: V(15.9, 1.42, -9.9), tgt: V(17.2, 0.75, -10.2) },
  ];
  const span = 26.44 - 19.15;
  const seg = (pick) => (t) => {
    let a = KEYS[0], b = KEYS[KEYS.length - 1];
    for (let j = 0; j < KEYS.length - 1; j++) {
      if (t >= 19.15 + span * KEYS[j].u && t <= 19.15 + span * KEYS[j + 1].u) { a = KEYS[j]; b = KEYS[j + 1]; break; }
    }
    const u = eio((t - (19.15 + span * a.u)) / (span * (b.u - a.u)));
    return pick(a).clone().lerp(pick(b), u);
  };
  const posAt = seg(k => k.pos), tgtAt = seg(k => k.tgt);
  const variants = [];
  for (const fx of [-0.9, -0.4, 0.2]) for (const fz of [-10.3, -10.7, -11.0])
    for (const tx2 of [0.8, 1.6, 2.4]) for (const tz2 of [-10.9, -11.2])
      for (const tEnd of [1.2, 2.2])
        variants.push({ from: V(fx, 0, fz), to: V(tx2, 0, tz2), tEnd });
  const good = [];
  for (const v of variants) {
    let ok = true;
    for (const t of times(19.15, 26.44)) {
      const kw = eio(Math.min(1, (t - 19.15) / v.tEnd));
      const p = V(v.from.x + (v.to.x - v.from.x) * kw, 0, v.from.z + (v.to.z - v.from.z) * kw);
      if (!okB(boxFor(V(p.x, CY, p.z), R, tgtAt(t), posAt(t), 52), true)) { ok = false; break; }
    }
    if (ok) good.push(v);
  }
  console.log('good count', good.length);
  for (const g of good.slice(0, 8)) console.log(' ', `from(${g.from.x},${g.from.z}) to(${g.to.x},${g.to.z}) tEnd ${g.tEnd}`);
}

console.log('--- GAG2 v2 ---');
{
  const good = [];
  const moms = [V(16.6, 0, -9.6), V(16.6, 0, -9.9), V(16.3, 0, -10.0)];
  const docs = [V(17.4, 0, -10.2), V(17.6, 0, -10.4)];
  const cams = [
    { a: V(14.4, 1.6, -8.2), b: V(15.3, 1.48, -8.9) },
    { a: V(14.0, 1.66, -7.8), b: V(14.9, 1.52, -8.6) },
  ];
  for (const C of cams) for (const mom of moms) for (const doc of docs)
    for (const tx of [17.9, 17.6, 18.2]) for (const ty of [0.75, 0.65, 0.55]) {
      let ok = true;
      for (const t of times(30.18, 33.86)) {
        const k = eio((t - 30.18) / 3.68);
        const pos = C.a.clone().lerp(C.b, k);
        const tgt = V(tx, ty, -10.0);
        if (!okB(boxFor(V(mom.x, CY, mom.z), R, tgt, pos, 50 - 4 * k), true) ||
            !okB(boxFor(V(doc.x, CY, doc.z), R, tgt, pos, 50 - 4 * k), false)) { ok = false; break; }
      }
      if (ok) good.push({ cam: [C.a.toArray(), C.b.toArray()].map(v => v.map(n => +n.toFixed(1))).join('->'), mom: [mom.x, mom.z], doc: [doc.x, doc.z], tx, ty });
    }
  console.log('good count', good.length);
  for (const g of good.slice(0, 6)) console.log(' ', JSON.stringify(g));
}
