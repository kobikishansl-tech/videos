// Parlour sweep v4 — camera stays inside the room (z <= -8.3, x -4..4).
// Doctor swept deep (z to -13.45) with furniture exclusion zones.
import * as THREE from 'three';

const W = 1080, H = 1920, AR = W / H;
const SAFE = { x0: 0.08 * W, x1: (1 - 0.08) * W, y0: 0.12 * H, y1: (1 - 0.20) * H };
const CAP_TOP = 0.60 * H;
const M = 6;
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
const DOC_CY = 0.6665 * 1.55, DOC_R = 0.146 * 1.55;
const MOM_CY = 0.6665 * 1.5, MOM_R = 0.146 * 1.5;

// exclusion zones (x0,x1,z0,z1) the doctor must NOT stand in:
const EXCLUDE = [
  [-1.35, 1.35, -14.0, -13.5],  // fireplace + hearth
  [2.35, 3.25, -13.4, -12.6],   // dress form
  [-3.3, -1.9, -13.6, -12.8],   // lab table
];
const inExclude = (x, z) => EXCLUDE.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);

// camera: keep inside the room. Option A = current path; B = slight pull-up on the spot.
const CAMS = [
  { name: 'current', a: V(3.6, 1.72, -8.4), b: V(2.7, 1.5, -9.4) },
  { name: 'up-in', a: V(3.6, 1.95, -8.35), b: V(2.9, 1.7, -9.3) },
];
const momPos = [V(-2.6, 0, -12.4), V(-3.0, 0, -12.2)];

const results = [];
for (const C of CAMS) {
  for (const mom of momPos) {
    const momHead = V(mom.x, MOM_CY, mom.z);
    for (let tgtX = -2.6; tgtX <= 1.4; tgtX += 0.2) {
      for (let tgtY = 1.2; tgtY <= 2.0; tgtY += 0.05) {
        for (let dx = -0.6; dx <= 2.2; dx += 0.2) {
          for (let dz = -10.0; dz >= -13.45; dz -= 0.15) {
            if (inExclude(dx, dz)) continue;
            let allOK = true;
            for (const k of [0, 0.25, 0.5, 0.75, 1]) {
              const pos = C.a.clone().lerp(C.b, k);
              const tgt = V(tgtX, tgtY, -12.2);
              const fov = 50 - 4.5 * k;
              const db = boxFor(V(dx, DOC_CY, dz), DOC_R, tgt, pos, fov);
              const mb = boxFor(momHead, MOM_R, tgt, pos, fov);
              const docOK = db && db[0] >= SAFE.x0 + M && db[2] <= SAFE.x1 - M && db[1] >= SAFE.y0 + M
                && db[3] <= SAFE.y1 - M && db[3] < CAP_TOP - M;
              const momOK = mb && mb[0] >= 15 && mb[2] <= W - 15 && mb[1] >= 10 && mb[3] < CAP_TOP - M;
              if (!docOK || !momOK) { allOK = false; break; }
            }
            if (allOK) {
              // prefer: small tgt change, doctor visible mid-frame (not tiny), camera close to original
              const docSize = boxFor(V(dx, DOC_CY, dz), DOC_R, V(tgtX, tgtY, -12.2), C.a.clone().lerp(C.b, 0.5), 50 - 4.5 * 0.5);
              const sizeScore = docSize ? (docSize[3] - docSize[1]) : 0;
              results.push({ cam: C.name, momZ: mom.z, tgtX: +tgtX.toFixed(1), tgtY: +tgtY.toFixed(2), dx: +dx.toFixed(1), dz: +dz.toFixed(2), docH: Math.round(sizeScore) });
            }
          }
        }
      }
    }
  }
}
console.log('total passing:', results.length);
// best = largest doctor head height, tie-break toward tgtY near 1.25 and current cam
results.sort((a, b) => b.docH - a.docH || Math.abs(a.tgtY - 1.25) - Math.abs(b.tgtY - 1.25));
for (const r of results.slice(0, 12)) console.log(r);
const pick = results[0];
if (pick) {
  const C = CAMS.find(c => c.name === pick.cam);
  console.log('detail:', JSON.stringify(pick));
  const momHead = V(-2.6, MOM_CY, pick.momZ);
  for (const k of [0, 0.25, 0.5, 0.75, 1]) {
    const pos = C.a.clone().lerp(C.b, k);
    const tgt = V(pick.tgtX, pick.tgtY, -12.2);
    const fov = 50 - 4.5 * k;
    const db = boxFor(V(pick.dx, DOC_CY, pick.dz), DOC_R, tgt, pos, fov);
    const mb = boxFor(momHead, MOM_R, tgt, pos, fov);
    console.log(`k=${k} doc=[${db.map(v => Math.round(v))}] mom=[${mb.map(v => Math.round(v))}]`);
  }
}
