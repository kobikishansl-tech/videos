/* sets/lane.js - WF025 set: a village lane between hedges and houses (original design).
 *
 *   const lane = RT.sets.lane(stage);  -> { name, group, origin, spots, views, mood, onMood, setDay, sun, hemi }
 *
 * Layout (local metres; set at world x = -900; camera side +z looking toward -z):
 *   - a dirt lane 4.2 wide running north-south (z), grass margins, a plank fence + hedges on the
 *     west side, three timber-framed houses on the east side, an oak pair near the well, the well
 *     itself at the lane bend, a cart, barrels, a lamp (glowing amber at night).
 *   - the lane "turns dark under the trees": the tree canopies sit over the north half, and the
 *     sun comes from high south, so the well end of the lane is the shaded end.
 * Light: golden hour key from the south-west + hemisphere bounce + camera fill; setDay(k) blends
 * golden (0) to noon (1) with a hotter sun and a blue-brighter sky, same contract as market.js.
 *
 * Spots (world): enter (z +10), south (z+5), center (z0), well (z-6), tree (z-8 east side), exit (z-12).
 */
window.RT = window.RT || {}; RT.sets = RT.sets || {};
RT.sets.lane = function (stage) {
  "use strict";
  const O = SF.outdoor, P = SF.paint, M = O.mats(), OX = -900;
  const group = new THREE.Group(); group.name = "set:lane";
  const root = new THREE.Group(); root.position.set(OX, 0, 0); group.add(root);
  if (stage && stage.scene && !stage.addSet) stage.scene.add(group);
  const W = (x, y, z) => [x + OX, y, z];
  const put = (obj, x, y, z, ry) => { obj.position.set(x, y, z); if (ry) obj.rotation.y = ry;
    obj.traverse((m) => { if (m.isMesh && !m.userData.noDepth && !m.userData.card) { m.castShadow = true; m.receiveShadow = true; } }); root.add(obj); return obj; };
  const lam = (map, o) => new THREE.MeshLambertMaterial(Object.assign({ map: map || null }, o || {}));  // TEXTURE first (M4 lesson)

  // ---- ground: the lane with grass margins, both were canvas textures
  const laneTex = O.paint.dirt({ seed: 71, base: "#b8a684" }); laneTex.repeat.set(1 / 4, 1 / 34);
  const grassTex = O.paint.grass({ seed: 72, base: "#6f8f3f" }); grassTex.repeat.set(1 / 6, 1 / 34);
  const lane = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 34), lam(laneTex));
  lane.rotation.x = -Math.PI / 2; lane.position.set(0, 0.002, -3);
  const marg = (x) => { const g = new THREE.Mesh(new THREE.PlaneGeometry(7, 34), lam(grassTex));
    g.rotation.x = -Math.PI / 2; g.position.set(x, -0.002, -3); g.receiveShadow = true; root.add(g); };
  lane.receiveShadow = true; lane.castShadow = false; root.add(lane); marg(-6.2); marg(6.2);

  // ---- east side: three jettied houses, door faces onto the lane
  const h1 = put(O.house({ seed: 61, w: 5.2, d: 6, floors: 2, }), 7.4, 0, -2.0, -Math.PI / 2);
  const h2 = put(O.house({ seed: 62, w: 4.6, d: 5.4, floors: 2, }), 7.9, 0, -9.4, -Math.PI / 2);
  const h3 = put(O.house({ seed: 63, w: 5.6, d: 6.2, floors: 1 }), 7.2, 0, 4.6, -Math.PI / 2);
  put(O.lamp({ h: 3.2, intensity: 1.6, distance: 7 }), 4.4, 0, 1.2);

  // ---- west side: fence + hedge line, gaps give glimpses
  put(O.fence({ len: 13, seed: 8 }), -4.9, 0, -1.5, Math.PI / 2);
  put(O.hedge({ len: 8, seed: 9 }), -4.9, 0, -9.8, Math.PI / 2);
  put(O.fence({ len: 6, seed: 10 }), -4.9, 0, 6.8, Math.PI / 2);

  // ---- the bend: the well, an oak pair leaning over it, a cart and barrels
  put(O.well({}), -1.7, 0, -6.0);
  put(O.tree({ seed: 21, h: 5.6 }), -4.2, 0, -7.6);
  put(O.tree({ seed: 22, h: 6.2 }), 4.6, 0, -11.5);
  put(O.cart({ seed: 5 }), 2.9, 0, 2.2, -0.4);
  put(O.barrel({ h: 0.9 }), 3.7, 0, 3.1);
  put(O.barrel({ h: 0.8 }), 3.2, 0, 3.8);

  // ---- sky: deep-noon blue by default via moodDay; the film starts golden
  const sky = O.sky(stage, group, { top: "#4f86cf", mid: "#8fb8ea", horizon: "#f6c890", below: "#a8bd98",
    clouds: [{ seed: 81, az: 0.4, el: 0.32, w: 16 }, { seed: 82, az: -0.8, el: 0.24, w: 14 }] });
  let skyDay = null;
  const daySky = () => skyDay || (skyDay = O.sky(stage, group, { top: "#3e7fd2", mid: "#70adf1", horizon: "#cfe0f2", below: "#adbca0",
    clouds: [{ seed: 83, az: 0.2, el: 0.3, w: 18 }] }));

  // ---- light: golden key low from the south-west (the well end sits in shade under the oaks)
  const hemi = new THREE.HemisphereLight(0x9cc0ff, 0x6a7a48, 1.0); root.add(hemi);
  const sun = new THREE.DirectionalLight(0xffcf9a, 3.0); sun.position.set(-9, 7, 12); sun.target.position.set(0, 0.8, -6);
  root.add(sun); root.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  { const c = sun.shadow.camera; c.left = -14; c.right = 14; c.top = 16; c.bottom = -14; c.near = 1; c.far = 60; }
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03;
  const rim = new THREE.DirectionalLight(0xffa060, 0.8); rim.position.set(2, 3, -12); rim.target.position.set(0, 1.1, -4); root.add(rim); root.add(rim.target);
  const ambient = new THREE.AmbientLight(0xfff0dc, 0.15); root.add(ambient);

  // ---- spots + views (world coords)
  const spots = { enter: W(0, 0, 10.5), south: W(-0.4, 0, 5.0), center: W(0, 0, 0), well: W(-1.6, 0, -5.2),
    tree: W(-3.0, 0, -7.2), exit: W(0.2, 0, -11.5) };
  const views = {
    aWide: { pos: W(-1.6, 3.0, 16.5), look: W(0.2, 1.4, -9), fov: 44 },
    bMed: { pos: W(2.6, 1.55, 12.2), look: W(0.2, 1.1, 8.8), fov: 42 },
    cWell: { pos: W(1.4, 1.5, -2.6), look: W(-1.6, 1.1, -5.2), fov: 40 },
    dLow: { pos: W(0.4, 0.5, -8.2), look: W(-1.6, 1.3, -5.4), fov: 40 },
    eBack: { pos: W(3.0, 2.2, 6.0), look: W(0, 1.4, -2), fov: 42 },
  };

  // ---- golden -> noon setDay, same contract as market.js
  const C = (h) => new THREE.Color(h), lerpC = (a, b, k) => a.clone().lerp(b, k), lerp = (a, b, k) => a + (b - a) * k;
  const GOLD = { key: C(0xffcf9a), keyI: 3.0, hemiS: C(0x9cc0ff), hemiG: C(0x6a7a48), hemiI: 1.0, rim: C(0xffa060), rimI: 0.8 };
  const NOON = { key: C(0xfff2dc), keyI: 4.0, hemiS: C(0xa8ccff), hemiG: C(0x8a9a58), hemiI: 1.18, rim: C(0xffe0b0), rimI: 0.4 };
  function setDay(k, st) {
    k = Math.max(0, Math.min(1, k || 0)); const d = k >= 0.5;
    sun.color.copy(lerpC(GOLD.key, NOON.key, k)); sun.intensity = lerp(GOLD.keyI, NOON.keyI, k);
    hemi.color.copy(lerpC(GOLD.hemiS, NOON.hemiS, k)); hemi.groundColor.copy(lerpC(GOLD.hemiG, NOON.hemiG, k)); hemi.intensity = lerp(GOLD.hemiI, NOON.hemiI, k);
    rim.color.copy(lerpC(GOLD.rim, NOON.rim, k)); rim.intensity = lerp(GOLD.rimI, NOON.rimI, k);
    sky.rig.visible = !d;
    if (d) { const sd = daySky(), cam = (st || stage || {}).camera; sd.rig.visible = true;
      if (cam) { const p = cam.position; sd.rig.position.set(p.x - group.position.x, p.y - group.position.y, p.z - group.position.z); sd.rig.updateMatrixWorld(true); } }
    else if (skyDay) skyDay.rig.visible = false;
  }
  const mood = { day: 0, clear: 0xf6c890, fog: [0xf2d9b0, 34, 130], glow: { haze: 0.0012, amount: 0.85 },
    grade: { sat: 1.32, contrast: 1.03, curve: 0.35, pivot: 0.45, warm: [1.06, 1.0, 0.92], warmAmt: 0.5, lift: [0.04, 0.028, 0.022], shadowTint: [0.92, 0.94, 1.1], shadowAmt: 0.3, vignette: 0.15, vigInner: 0.3, vigOuter: 1.0 } };
  const moodDay = { day: 1, clear: 0x9cc0e8, fog: [0xb8d0ec, 30, 120], glow: { haze: 0.0008, amount: 0.8 },
    grade: { sat: 1.32, contrast: 1.02, curve: 0.35, warmAmt: 0.45, lift: [0.035, 0.022, 0.022], vignette: 0.15, vigInner: 0.3, vigOuter: 1.0 } };

  return { name: "lane", group, origin: [OX, 0, 0], spots, views, mood, moodDay,
    onMood: (m, st) => setDay(m && typeof m.day === "number" ? m.day : 0, st), setDay, sun, hemi, rim, sky, houses: [h1, h2, h3] };
};
