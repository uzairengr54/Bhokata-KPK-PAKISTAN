import * as THREE from 'three';
import { LANDMARKS } from './spots.js';
import { makeBrickTexture, makePlasterTexture, makeStripeTexture, makeClockTexture, makePakistanFlagTexture } from './textures.js';

const std = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
function mesh(geo, mat, x = 0, y = 0, z = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = shadow; m.receiveShadow = true; return m;
}
function boxAt(g, mat, w, h, d, x, y, z) { const m = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y + h / 2, z); g.add(m); return m; }
function repeatTex(t, rx, ry) { const c = t.clone(); c.needsUpdate = true; c.repeat.set(rx, ry); return c; }

function archShape(w, h) {
  const s = new THREE.Shape(); const r = w / 2;
  s.moveTo(-r, 0); s.lineTo(-r, h - r * 1.2);
  s.quadraticCurveTo(-r, h - r * 0.2, 0, h); s.quadraticCurveTo(r, h - r * 0.2, r, h - r * 1.2); s.lineTo(r, 0); s.closePath();
  return s;
}
function domeGeo(r, tall = 1.25) {
  const pts = [];
  const prof = [[1.0, 0], [1.08, 0.16], [1.05, 0.42], [0.88, 0.7], [0.55, 0.98], [0.25, 1.18], [0.07, 1.28], [0.0, 1.32]];
  prof.forEach(([a, b]) => pts.push(new THREE.Vector2(a * r, b * r * tall)));
  return new THREE.LatheGeometry(pts, 40);
}

const MAT = {
  white: () => std({ color: 0xf4efe3, map: makePlasterTexture(), roughness: 0.75 }),
  gold: () => std({ color: 0xd6a62c, metalness: 0.45, roughness: 0.35, emissive: 0x3a2800 }),
  dark: () => std({ color: 0x2c2a2a, roughness: 0.9 }),
  sand: () => std({ color: 0xd9c19a, map: makePlasterTexture('#e9dcc2'), roughness: 0.9 }),
};

/* ------------------------------------------------------------ Mahabat Khan Mosque */
export function buildMosque() {
  const g = new THREE.Group();
  const white = MAT.white(), gold = MAT.gold(), dark = MAT.dark();
  const brick = std({ map: repeatTex(makeBrickTexture('#b0553f'), 8, 2), color: 0xffffff });
  const sand = MAT.sand();

  // courtyard slab + low arcade walls
  boxAt(g, sand, 84, 0.5, 60, 14, 0, 0);
  boxAt(g, brick, 84, 6, 1.6, 14, 0.5, -30); boxAt(g, brick, 84, 6, 1.6, 14, 0.5, 30);
  boxAt(g, brick, 1.6, 6, 60, 56, 0.5, 0);
  // wudu pool
  const water = mesh(new THREE.PlaneGeometry(10, 7), new THREE.MeshStandardMaterial({ color: 0x4a8aa8, roughness: 0.1, metalness: 0.2 }), 18, 0.55, 0, false);
  water.rotation.x = -Math.PI / 2; g.add(water);
  boxAt(g, white, 11, 0.4, 8, 18, 0.45, 0).position.y -= 0.0;

  // prayer hall (west side)
  boxAt(g, white, 18, 14, 50, -22, 0.5, 0);
  boxAt(g, brick, 18.4, 1.2, 50.4, -22, 0.5, 0);
  // iwan portal
  boxAt(g, white, 4, 24, 15, -11, 0.5, 0);
  const rim = mesh(new THREE.ShapeGeometry(archShape(11, 20)), std({ color: 0xcfc6b2 }), -8.95, 1.0, 0, false); rim.rotation.y = Math.PI / 2; g.add(rim);
  const rec = mesh(new THREE.ShapeGeometry(archShape(8.6, 17.5)), std({ color: 0x1f3d4f, roughness: 0.6 }), -8.9, 1.0, 0, false); rec.rotation.y = Math.PI / 2; g.add(rec);
  // arched niches on facade
  for (let i = -3; i <= 3; i++) {
    if (Math.abs(i) < 2) continue;
    const z = i * 6.6;
    const n = mesh(new THREE.ShapeGeometry(archShape(3.6, 7.5)), std({ color: 0x2a3a46 }), -12.95, 2.0, z, false); n.rotation.y = Math.PI / 2; g.add(n);
  }
  // domes: centre taller, flanked by two
  const domePos = [[0, 9.5], [-17, 6.8], [17, 6.8]];
  domePos.forEach(([z, r]) => {
    const drum = mesh(new THREE.CylinderGeometry(r * 0.95, r * 1.0, 3.2, 28), white, -22, 14.5 + 1.6, z); g.add(drum);
    const dome = mesh(domeGeo(r * 0.98), white, -22, 14.5 + 3.2, z); g.add(dome);
    const fin = mesh(new THREE.CylinderGeometry(0.1, 0.28, 3.2 + r * 0.2, 8), gold, -22, 14.5 + 3.2 + r * 1.3 * 1.25 + 0.5, z); g.add(fin);
    const ball = mesh(new THREE.SphereGeometry(0.42, 12, 8), gold, -22, 14.5 + 3.2 + r * 1.3 * 1.25 + 1.8, z); g.add(ball);
  });
  // chhatris on roof corners
  [[-29, 23], [-29, -23], [-15, 23], [-15, -23]].forEach(([x, z]) => {
    for (const [dx, dz] of [[-.8, -.8], [.8, -.8], [-.8, .8], [.8, .8]]) g.add(mesh(new THREE.CylinderGeometry(0.14, 0.14, 3, 6), white, x + dx, 14.5 + 1.5, z + dz));
    g.add(mesh(new THREE.SphereGeometry(1.4, 16, 10, 0, 6.3, 0, 1.6), white, x, 14.5 + 3, z));
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.1, 1.5, 6), gold, x, 14.5 + 5, z));
  });
  // minarets
  const minaret = (x, z, H) => {
    const mg = new THREE.Group(); mg.position.set(x, 0, z);
    mg.add(mesh(new THREE.CylinderGeometry(1.7, 2.1, 1.5, 8), brick, 0, 0.75, 0));
    mg.add(mesh(new THREE.CylinderGeometry(1.15, 1.55, H * 0.62, 8), white, 0, 1.5 + H * 0.31, 0));
    const by = 1.5 + H * 0.62;
    mg.add(mesh(new THREE.CylinderGeometry(2.0, 1.7, 0.7, 8), white, 0, by + 0.35, 0));
    for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; mg.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.0, 5), white, Math.cos(a) * 1.9, by + 1.2, Math.sin(a) * 1.9, false)); }
    mg.add(mesh(new THREE.CylinderGeometry(2.0, 2.0, 0.18, 8), white, 0, by + 1.75, 0));
    mg.add(mesh(new THREE.CylinderGeometry(0.85, 1.1, H * 0.22, 8), white, 0, by + 0.7 + H * 0.11, 0));
    const ty = by + 0.7 + H * 0.22;
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; mg.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.2, 5), white, Math.cos(a) * 1.05, ty + 1.1, Math.sin(a) * 1.05, false)); }
    mg.add(mesh(new THREE.SphereGeometry(1.25, 14, 8, 0, 6.3, 0, 1.5), white, 0, ty + 2.2, 0));
    mg.add(mesh(new THREE.CylinderGeometry(0.04, 0.12, 2.2, 6), gold, 0, ty + 3.9, 0));
    g.add(mg);
  };
  minaret(-9.5, 12.5, 36); minaret(-9.5, -12.5, 36); minaret(-9.5, 26.5, 28); minaret(-9.5, -26.5, 28);
  // courtyard arcade niches
  for (let i = -6; i <= 6; i++) { const n = mesh(new THREE.ShapeGeometry(archShape(3, 4.5)), std({ color: 0x3a2e28 }), 14 + i * 6.2, 1.0, -29.15, false); g.add(n); const n2 = n.clone(); n2.position.z = 29.15; n2.rotation.y = Math.PI; g.add(n2); }
  return g;
}

/* ------------------------------------------------------------ Ghanta Ghar (Clock Tower) */
export function buildClockTower() {
  const g = new THREE.Group();
  const stripe = std({ map: repeatTex(makeStripeTexture('#a63d2f', '#efe6d3'), 3, 1), color: 0xffffff });
  const sand = std({ color: 0xe2c79a, map: makePlasterTexture('#efdcb8') });
  const white = MAT.white(), gold = MAT.gold();
  const roof = std({ color: 0x2f7e78, roughness: 0.6 });
  boxAt(g, sand, 15, 1.2, 15, 0, 0, 0);
  boxAt(g, stripe, 10, 9, 10, 0, 1.2, 0);
  boxAt(g, white, 10.8, 0.8, 10.8, 0, 10.2, 0);
  boxAt(g, sand, 7.6, 13, 7.6, 0, 11, 0);
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
    const a = mesh(new THREE.ShapeGeometry(archShape(2.6, 6)), std({ color: 0x2a3340 }), dx * 3.85, 13.2, dz * 3.85, false);
    a.rotation.y = Math.atan2(dx, dz); g.add(a);
  });
  boxAt(g, white, 8.6, 0.7, 8.6, 0, 24, 0);
  boxAt(g, sand, 7.6, 7, 7.6, 0, 24.7, 0);
  const clockTex = makeClockTexture();
  const faceMat = new THREE.MeshBasicMaterial({ map: clockTex });
  [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dz]) => {
    const f = new THREE.Mesh(new THREE.CircleGeometry(2.9, 40), faceMat); f.position.set(dx * 3.85, 28.2, dz * 3.85); f.rotation.y = Math.atan2(dx, dz); g.add(f);
  });
  boxAt(g, white, 8.8, 0.7, 8.8, 0, 31.7, 0);
  // pavilion
  for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) g.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 5, 8), white, dx, 34.9, dz));
  g.add(mesh(new THREE.ConeGeometry(5.6, 5.5, 4), roof, 0, 40.2, 0)).rotation.y = Math.PI / 4;
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.2, 5, 6), gold, 0, 45.5, 0));
  g.userData.clockTex = clockTex;
  return g;
}

/* ------------------------------------------------------------ Bala Hisar Fort */
export function buildFort() {
  const g = new THREE.Group();
  const { hx, hz } = LANDMARKS.fort;
  const wallMat = std({ map: repeatTex(makeBrickTexture('#a9845c', '#c9b48e', 14), 40, 3), color: 0xffffff, roughness: 0.95 });
  const H = 17, T = 7;
  boxAt(g, wallMat, hx * 2, H, T, 0, 0, -hz); boxAt(g, wallMat, hx * 2, H, T, 0, 0, hz);
  boxAt(g, wallMat, T, H, hz * 2, -hx, 0, 0); boxAt(g, wallMat, T, H, hz * 2, hx, 0, 0);
  // merlons
  const merGeo = new THREE.BoxGeometry(1.8, 1.7, 1.1); merGeo.translate(0, 0.85, 0);
  const merPos = [];
  for (let x = -hx; x <= hx; x += 3.6) { merPos.push([x, -hz - T / 2 + 0.6, 0]); merPos.push([x, -hz + T / 2 - 0.6, 0]); merPos.push([x, hz - T / 2 + 0.6, 0]); merPos.push([x, hz + T / 2 - 0.6, 0]); }
  for (let z = -hz; z <= hz; z += 3.6) { merPos.push([-hx - T / 2 + 0.6, z, 1]); merPos.push([-hx + T / 2 - 0.6, z, 1]); merPos.push([hx - T / 2 + 0.6, z, 1]); merPos.push([hx + T / 2 - 0.6, z, 1]); }
  const mer = new THREE.InstancedMesh(merGeo, wallMat, merPos.length); mer.castShadow = true;
  const mm = new THREE.Matrix4(), qq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
  merPos.forEach((p, i) => { if (p[2]) mm.compose(new THREE.Vector3(p[0], H, p[1]), qq, new THREE.Vector3(1, 1, 1)); else mm.makeTranslation(p[0], H, p[1]); mer.setMatrixAt(i, mm); });
  g.add(mer);
  // bastions
  const towers = [[-hx, -hz], [hx, -hz], [-hx, hz], [hx, hz], [0, -hz], [0, hz], [-hx, 0], [hx, 0], [-hx / 2, -hz], [hx / 2, -hz], [-hx / 2, hz], [hx / 2, hz]];
  towers.forEach(([x, z]) => { g.add(mesh(new THREE.CylinderGeometry(9, 10.5, H + 5, 16), wallMat, x, (H + 5) / 2, z)); g.add(mesh(new THREE.CylinderGeometry(9.6, 9, 1.6, 16), wallMat, x, H + 5.8, z)); });
  // gatehouse (east face)
  boxAt(g, wallMat, 14, 26, 24, hx + 4, 0, 0);
  const gate = mesh(new THREE.ShapeGeometry(archShape(8, 14)), std({ color: 0x1a1613 }), hx + 11.05, 0.2, 0, false); gate.rotation.y = Math.PI / 2; g.add(gate);
  // inner buildings
  const inner = std({ color: 0xcdb48e, map: makePlasterTexture('#e6d6b6') });
  for (let i = 0; i < 12; i++) boxAt(g, inner, 18 + (i % 3) * 6, 5 + (i % 4) * 2, 14 + (i % 2) * 8, -hx + 30 + (i % 6) * 36, 0, -hz + 30 + Math.floor(i / 6) * 70);
  // flag pole inside
  const pole = mesh(new THREE.CylinderGeometry(0.2, 0.3, 40, 8), std({ color: 0xcccccc, metalness: 0.5 }), 0, 20, 0); g.add(pole);
  g.userData.flagAt = new THREE.Vector3(0, 36, 0);
  // ground
  const floor = mesh(new THREE.PlaneGeometry(hx * 2, hz * 2), std({ color: 0x9a8668 }), 0, 0.15, 0, false); floor.rotation.x = -Math.PI / 2; g.add(floor);
  return g;
}

/* ------------------------------------------------------------ Gor Khatri */
export function buildGorKhatri() {
  const g = new THREE.Group();
  const brick = std({ map: repeatTex(makeBrickTexture('#a85a42', '#d3c3a6', 14), 12, 1.2), color: 0xffffff });
  const white = MAT.white(), gold = MAT.gold();
  const w = 48, d = 40, H = 8;
  boxAt(g, brick, w * 2, H, 2, 0, 0, -d); boxAt(g, brick, w * 2, H, 2, 0, 0, d);
  boxAt(g, brick, 2, H, d * 2, -w, 0, 0); boxAt(g, brick, 2, H, d * 2, w, 0, 0);
  // gate towers
  for (const z of [-5, 5]) boxAt(g, brick, 6, 16, 6, -w, 0, z * 1.6);
  const gate = mesh(new THREE.ShapeGeometry(archShape(6, 9)), std({ color: 0x1a1613 }), -w - 1.05, 0.2, 0, false); gate.rotation.y = -Math.PI / 2; g.add(gate);
  // central mosque + dome
  boxAt(g, white, 20, 9, 14, 6, 0, -4);
  g.add(mesh(domeGeo(5.8), white, 6, 9, -4)); g.add(mesh(new THREE.CylinderGeometry(0.1, 0.2, 3, 6), gold, 6, 9 + 8.6, -4));
  g.add(mesh(domeGeo(3.2), white, -2, 9, -4));
  // small temple tower
  boxAt(g, white, 7, 12, 7, 20, 0, 14); g.add(mesh(new THREE.ConeGeometry(4.6, 6, 8), std({ color: 0xe9e2d0 }), 20, 15, 14));
  // minaret
  g.add(mesh(new THREE.CylinderGeometry(0.9, 1.3, 22, 8), white, -10, 11, 12));
  g.add(mesh(new THREE.SphereGeometry(1.2, 12, 8, 0, 6.3, 0, 1.5), white, -10, 22.4, 12));
  const floor = mesh(new THREE.PlaneGeometry(w * 2, d * 2), std({ color: 0xb59f7c }), 0, 0.15, 0, false); floor.rotation.x = -Math.PI / 2; g.add(floor);
  return g;
}

/* ------------------------------------------------------------ Pakistani flag with wave shader */
let flagMat = null; const flagUniforms = { uTime: { value: 0 } };
export function flagMaterial() {
  if (flagMat) return flagMat;
  const ft = makePakistanFlagTexture();
  flagMat = new THREE.MeshLambertMaterial({ map: ft, emissiveMap: ft, emissive: 0xffffff, emissiveIntensity: 0.55, side: THREE.DoubleSide });
  flagMat.onBeforeCompile = (s) => {
    s.uniforms.uTime = flagUniforms.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float k = (position.x + 0.9) / 1.8;
        transformed.z += sin(position.x * 4.0 - uTime * 6.0 + position.y * 1.6) * 0.16 * k;
        transformed.y += sin(position.x * 3.0 - uTime * 5.0) * 0.04 * k;`);
  };
  return flagMat;
}
export const setFlagTime = (t) => { flagUniforms.uTime.value = t; };
export function makeFlag(scale = 1) {
  const g = new THREE.Group();
  const pole = mesh(new THREE.CylinderGeometry(0.035 * scale, 0.045 * scale, 4.2 * scale, 8), std({ color: 0xdedede, metalness: 0.4, roughness: 0.4 }), 0, 2.1 * scale, 0);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.8 * scale, 1.2 * scale, 14, 6), flagMaterial());
  cloth.position.set(0.9 * scale, 3.5 * scale, 0); cloth.castShadow = true;
  g.add(pole, cloth);
  return g;
}

/* ------------------------------------------------------------ Hero rooftop you stand on (local -Z = view direction) */
export function buildHeroRoof(spot, kitePalette) {
  const g = new THREE.Group();
  const R = spot.roofH;
  const wallCol = new THREE.Color(spot.wall);
  const parapetMat = std({ color: wallCol.clone().multiplyScalar(1.0), map: makePlasterTexture('#f2e6dc'), roughness: 0.95 });
  const capMat = std({ color: wallCol.clone().lerp(new THREE.Color(0xffffff), 0.45), roughness: 0.9 });
  const P = 1.1, half = 6;
  // parapet walls
  const wall = (w, d, x, z) => { const m = mesh(new THREE.BoxGeometry(w, P, d), parapetMat, x, R + P / 2, z); g.add(m); const c = mesh(new THREE.BoxGeometry(w + (w > d ? 0 : 0.18), 0.1, d + (d > w ? 0 : 0.18)), capMat, x, R + P + 0.05, z); g.add(c); };
  wall(12, 0.35, 0, -half + 0.175); wall(12, 0.35, 0, half - 0.175); wall(0.35, 12, -half + 0.175, 0); wall(0.35, 12, half - 0.175, 0);
  // floor
  const floorMat = std({ color: 0xb4aea6, roughness: 1, map: makePlasterTexture('#d2ccc2') });
  const floor = mesh(new THREE.PlaneGeometry(11.6, 11.6), floorMat, 0, R + 0.02, 0, false); floor.rotation.x = -Math.PI / 2; g.add(floor);
  // stair room at the back
  const mum = mesh(new THREE.BoxGeometry(3.2, 2.7, 3.0), parapetMat, 3.6, R + 1.35, 4.0); g.add(mum);
  const door = mesh(new THREE.BoxGeometry(1.0, 2.0, 0.05), std({ color: 0x3b6e8f }), 3.6, R + 1.05, 2.48, false); g.add(door);
  // water tank on stand
  const tank = mesh(new THREE.CylinderGeometry(0.85, 0.95, 1.5, 14), std({ color: 0x15171c, roughness: 0.4 }), -3.6, R + 2.0, 4.0); g.add(tank);
  for (const [x, z] of [[-4.2, 3.4], [-3.0, 3.4], [-4.2, 4.6], [-3.0, 4.6]]) g.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.2, 5), std({ color: 0x444 }), x, R + 0.6, z));
  // charpai
  const wood = std({ color: 0x8a5a2b, roughness: 0.8 });
  const cot = new THREE.Group(); cot.position.set(-3.4, R, 0.6);
  cot.add(mesh(new THREE.BoxGeometry(1.0, 0.07, 1.9), std({ color: 0xd6b25e, roughness: 1 }), 0, 0.42, 0));
  for (const [x, z] of [[-.5, -.95], [.5, -.95], [-.5, .95], [.5, .95]]) cot.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 6), wood, x, 0.21, z));
  cot.add(mesh(new THREE.BoxGeometry(1.1, 0.07, 0.08), wood, 0, 0.45, -.95)); cot.add(mesh(new THREE.BoxGeometry(1.1, 0.07, 0.08), wood, 0, 0.45, .95));
  g.add(cot);
  // flag on the front-right of the roof
  const flag = makeFlag(1.15); flag.position.set(4.7, R, -5.2); flag.rotation.y = 0.08; g.add(flag);
  // stack of kites leaning on parapet (front-left)
  const stackG = new THREE.Group(); stackG.position.set(-2.6, R + 0.05, -5.15); g.add(stackG);
  g.userData.stackAnchor = stackG;
  // clay pots with plants
  for (let i = 0; i < 3; i++) {
    g.add(mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.4, 10), std({ color: 0xb3593c }), 2.2 + i * 0.7, R + 0.2, 5.2 - i * 0.05));
    g.add(mesh(new THREE.SphereGeometry(0.28, 8, 6), std({ color: 0x3f7a35, roughness: 1 }), 2.2 + i * 0.7, R + 0.62, 5.2 - i * 0.05));
  }
  // pigeon coop (kabootar khana)
  const coop = mesh(new THREE.BoxGeometry(1.8, 1.3, 1.2), wood, -4.9, R + 0.65, -2.2); g.add(coop);
  g.add(mesh(new THREE.BoxGeometry(2.0, 0.08, 1.4), std({ color: 0x3b4a58 }), -4.9, R + 1.36, -2.2));
  g.position.set(spot.x, 0, spot.z);
  g.rotation.y = -spot.heading * Math.PI / 180;
  return g;
}
