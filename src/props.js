import * as THREE from 'three';
import { mulberry32 } from './util.js';
import { makeCloudTexture } from './textures.js';

/* ---------------- pigeons (kabootar) circling over the rooftops ---------------- */
export function createPigeons() {
  const body = new THREE.OctahedronGeometry(0.5, 0); body.scale(1.0, 0.45, 0.45);
  const wings = new THREE.PlaneGeometry(0.45, 1.5); wings.rotateX(-Math.PI / 2); wings.rotateY(0); // along z
  const geo = mergeSimple(body, wings);
  const N = 70;
  const phase = new Float32Array(N);
  const rnd = mulberry32(77);
  for (let i = 0; i < N; i++) phase[i] = rnd() * 6.28;
  geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x6a6f7a, side: THREE.DoubleSide });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uniforms.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; attribute float aPhase;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += abs(position.z) * sin(uTime * 13.0 + aPhase) * 0.9;');
  };
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.frustumCulled = false;
  const cols = [0xdfe3ea, 0xb9bfca, 0x8a909b, 0xf1f1f1, 0xc9bfb4];
  const c = new THREE.Color();
  const flocks = [];
  const per = 14;
  const birds = [];
  for (let i = 0; i < N; i++) {
    const f = Math.floor(i / per);
    if (!flocks[f]) flocks[f] = { cx: 0, cz: 0, r: 25 + rnd() * 50, y: 28 + rnd() * 40, sp: (0.25 + rnd() * 0.2) * (rnd() < 0.5 ? 1 : -1), off: rnd() * 6 };
    birds.push({ f, a: rnd() * 6.28, rr: rnd() * 14, dy: (rnd() - 0.5) * 6, s: 0.9 });
    c.setHex(cols[Math.floor(rnd() * cols.length)]); mesh.setColorAt(i, c);
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  return {
    mesh,
    setCenter(x, z, heading) {
      const dx = Math.sin(heading), dz = -Math.cos(heading);
      flocks.forEach((f, i) => { f.cx = x + dx * (60 + i * 55) + (i % 2 ? 40 : -40) * dz; f.cz = z + dz * (60 + i * 55) - (i % 2 ? 40 : -40) * dx; });
    },
    update(t) {
      uniforms.uTime.value = t;
      birds.forEach((b, i) => {
        const f = flocks[b.f];
        const ang = b.a + t * f.sp + b.rr * 0.01;
        const r = f.r + b.rr;
        p.set(f.cx + Math.cos(ang) * r, f.y + b.dy + Math.sin(t * 0.7 + i) * 1.2, f.cz + Math.sin(ang) * r);
        const dirx = -Math.sin(ang) * Math.sign(f.sp), dirz = Math.cos(ang) * Math.sign(f.sp);
        q.setFromAxisAngle(up, Math.atan2(-dirz, dirx));
        const bank = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.35 * Math.sign(f.sp));
        q.multiply(bank);
        m.compose(p, q, s.set(b.s, b.s, b.s)); mesh.setMatrixAt(i, m);
      });
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
function mergeSimple(a, b) {
  const pa = a.toNonIndexed(), pb = b.toNonIndexed();
  const g = new THREE.BufferGeometry();
  const n = (x) => x.attributes.position.array;
  const pos = new Float32Array(n(pa).length + n(pb).length); pos.set(n(pa), 0); pos.set(n(pb), n(pa).length);
  const nor = new Float32Array(pos.length); nor.set(pa.attributes.normal.array, 0); nor.set(pb.attributes.normal.array, pa.attributes.normal.array.length);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}

/* ---------------- distant ambient kites (the Peshawar sky is full of them) ---------------- */
export function createAmbientKites(count = 90) {
  const rnd = mulberry32(555);
  const geo = new THREE.BufferGeometry();
  const v = new Float32Array([0, 1.6, 0, 1.1, 0.35, 0, 0, -1.6, 0, 0, 1.6, 0, 0, -1.6, 0, -1.1, 0.35, 0]);
  geo.setAttribute('position', new THREE.BufferAttribute(v, 3)); geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, count); mesh.frustumCulled = false;
  const pal = [0xff3b4a, 0xffd23f, 0x2f8bff, 0x2ee59d, 0xff8a1f, 0xffffff, 0xd64bff, 0x16a34a, 0xff77b7, 0x111111];
  const c = new THREE.Color();
  const ks = [];
  for (let i = 0; i < count; i++) {
    c.setHex(pal[Math.floor(rnd() * pal.length)]); mesh.setColorAt(i, c);
    ks.push({ a: rnd() * 6.283, r: 90 + Math.pow(rnd(), 1.6) * 900, y: 28 + rnd() * 150, ph: rnd() * 6.28, sz: 0.9 + rnd() * 0.7, ax: 0, az: 0 });
  }
  const lg = new THREE.BufferGeometry();
  const lp = new Float32Array(count * 6); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.10 }));
  lines.frustumCulled = false;
  const g = new THREE.Group(); g.add(mesh, lines);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), tmp = new THREE.Object3D();
  let cx = 0, cz = 0;
  return {
    group: g,
    setCenter(x, z) { cx = x; cz = z; ks.forEach((k) => { k.ax = cx + Math.cos(k.a) * k.r * 0.55; k.az = cz + Math.sin(k.a) * k.r * 0.55; }); },
    update(t, camPos) {
      ks.forEach((k, i) => {
        const wob = Math.sin(t * 0.7 + k.ph);
        p.set(cx + Math.cos(k.a + wob * 0.004) * k.r + Math.sin(t * 0.4 + k.ph) * 4, k.y + Math.sin(t * 0.9 + k.ph * 2) * 3, cz + Math.sin(k.a) * k.r + Math.cos(t * 0.5 + k.ph) * 4);
        tmp.position.copy(p); tmp.lookAt(camPos); tmp.rotateZ(Math.sin(t * 1.3 + k.ph) * 0.35 + k.ph * 0.05);
        const sc = k.sz * (1 + k.r / 500);
        tmp.scale.set(sc, sc, sc); tmp.updateMatrix(); mesh.setMatrixAt(i, tmp.matrix);
        lp[i * 6] = k.ax; lp[i * 6 + 1] = 12; lp[i * 6 + 2] = k.az; lp[i * 6 + 3] = p.x; lp[i * 6 + 4] = p.y - 1; lp[i * 6 + 5] = p.z;
      });
      mesh.instanceMatrix.needsUpdate = true; lg.attributes.position.needsUpdate = true;
    },
  };
}

/* ---------------- clouds ---------------- */
export function createClouds(sunDir) {
  const tex = makeCloudTexture();
  const g = new THREE.Group(); const rnd = mulberry32(9);
  for (let i = 0; i < 26; i++) {
    const m = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.35 + rnd() * 0.3, depthWrite: false, fog: false, color: 0xffe3c8 });
    const s = new THREE.Sprite(m); const a = rnd() * 6.283, r = 4000 + rnd() * 22000;
    s.position.set(Math.cos(a) * r, 1800 + rnd() * 2600, Math.sin(a) * r); s.scale.set(4500 + rnd() * 6000, 1400 + rnd() * 1600, 1);
    g.add(s);
  }
  return g;
}

/* ---------------- bunting strings (jhandiyan) ---------------- */
export function createBunting(roofs, centers) {
  const rnd = mulberry32(1414);
  const pos = [], col = [];
  const palette = [[0.0, 0.45, 0.2], [1, 1, 1], [0.85, 0.15, 0.15], [1, 0.8, 0.1]];
  const near = roofs.filter((r) => centers.some((c) => Math.hypot(r.x - c.x, r.z - c.z) < 150));
  for (let i = 0; i < 70 && near.length > 2; i++) {
    const a = near[Math.floor(rnd() * near.length)];
    const cands = near.filter((b) => { const d = Math.hypot(a.x - b.x, a.z - b.z); return d > 14 && d < 36; });
    if (!cands.length) continue;
    const b = cands[Math.floor(rnd() * cands.length)];
    const ya = a.h + 2.0, yb = b.h + 2.0, n = 14, sag = 1.6;
    for (let k = 0; k < n; k++) {
      const t0 = (k + 0.15) / n, t1 = (k + 0.85) / n, tm = (t0 + t1) / 2;
      const P = (t) => [a.x + (b.x - a.x) * t, ya + (yb - ya) * t - Math.sin(Math.PI * t) * sag, a.z + (b.z - a.z) * t];
      const p0 = P(t0), p1 = P(t1), pm = P(tm); pm[1] -= 0.9;
      pos.push(...p0, ...p1, ...pm);
      const c = palette[k % palette.length]; for (let j = 0; j < 3; j++) col.push(...c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  return new THREE.Mesh(geo, mat);
}
