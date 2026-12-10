import * as THREE from 'three';
import { makeKiteTexture } from './textures.js';

export const KITE_STYLES = [
  { style: 'halves',   a: '#e8242c', b: '#ffd21f', c: '#ffffff' },
  { style: 'quarters', a: '#1e7bff', b: '#ffe14a', c: '#ffffff' },
  { style: 'stripes',  a: '#2bd17e', b: '#ff4fa3', c: '#ffffff' },
  { style: 'pak',      a: '#01411C', b: '#ffffff', c: '#01411C' },
  { style: 'halves',   a: '#ff8a1f', b: '#7a2cff', c: '#ffffff' },
  { style: 'quarters', a: '#ff4fa3', b: '#18c8ff', c: '#ffffff' },
  { style: 'tri',      a: '#ffd21f', b: '#e8242c', c: '#1e7bff' },
  { style: 'stripes',  a: '#9a3cff', b: '#ffe14a', c: '#ffffff' },
];
const texCache = new Map();
function styleTexture(i) {
  const k = i % KITE_STYLES.length;
  if (!texCache.has(k)) { const s = KITE_STYLES[k]; texCache.set(k, makeKiteTexture(s.style, s.a, s.b, s.c)); }
  return texCache.get(k);
}

let faceGeo = null;
function getFaceGeo() {
  if (faceGeo) return faceGeo;
  const T = [0, 1.6, 0], R = [1.1, 0.35, -0.05], B = [0, -1.6, 0], L = [-1.1, 0.35, -0.05], C = [0, 0.35, 0.16];
  const tris = [T, L, C, L, B, C, T, C, R, C, B, R];
  const pos = new Float32Array(tris.flat()); const uv = new Float32Array(tris.length * 2);
  tris.forEach((v, i) => { uv[i * 2] = v[0] / 2.2 + 0.5; uv[i * 2 + 1] = v[1] / 3.2 + 0.5; });
  faceGeo = new THREE.BufferGeometry();
  faceGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); faceGeo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  faceGeo.computeVertexNormals();
  return faceGeo;
}

export class KiteMesh extends THREE.Group {
  constructor(styleIdx = 0, size = 1) {
    super();
    const tex = styleTexture(styleIdx);
    const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.5, side: THREE.DoubleSide, roughness: 0.7 });
    this.face = new THREE.Mesh(getFaceGeo(), mat); this.face.castShadow = false; this.add(this.face);
    const wood = new THREE.MeshBasicMaterial({ color: 0x4a2e16 });
    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 3.2, 4), wood); spine.position.set(0, 0, 0.01); this.add(spine);
    const bar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.15, 4), wood); bar1.rotation.z = Math.PI / 2 + 0.0; bar1.position.set(0.55, 0.36, 0.05); this.add(bar1);
    const bar2 = bar1.clone(); bar2.position.x = -0.55; this.add(bar2);
    // tail
    this.tail = [];
    const tcols = [0xffffff, 0xff4040, 0xffffff, 0xffd21f, 0xffffff, 0xff4040, 0xffffff];
    for (let i = 0; i < 7; i++) {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.8), new THREE.MeshBasicMaterial({ color: tcols[i], side: THREE.DoubleSide }));
      s.userData.i = i; this.add(s); this.tail.push(s);
    }
    this.scale.setScalar(size * 2.5); // gameplay-scale kites so they read from 100-300 m
    this.seed = Math.random() * 10;
  }
  animate(t, speed, bank) {
    const s = this.seed;
    for (const seg of this.tail) {
      const i = seg.userData.i + 1;
      seg.position.set(Math.sin(t * 5 + i * 0.9 + s) * 0.18 * i - bank * 0.4 * i, -1.9 - i * 0.78, -0.02 * i);
      seg.rotation.z = Math.sin(t * 5 + i * 0.9 + s) * 0.5; seg.rotation.y = Math.sin(t * 3 + i) * 0.6;
    }
  }
  setFalling(f) { this.fall = f; }
}

/** Camera-facing ribbon so the string reads as a thin bright line at any distance. */
export class Ribbon {
  constructor(n = 24, color = 0xffffff, opacity = 0.95) {
    this.n = n;
    const pos = new Float32Array(n * 2 * 3);
    const idx = [];
    for (let i = 0; i < n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); this.geo.setIndex(idx);
    this.mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, opacity, toneMapped: false });
    this.mesh = new THREE.Mesh(this.geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    this.pts = Array.from({ length: n }, () => new THREE.Vector3());
    this._t = new THREE.Vector3(); this._v = new THREE.Vector3(); this._s = new THREE.Vector3();
  }
  /** fill pts with a sagging line from a to b */
  setLine(a, b, sag = 0, bow = null) {
    const n = this.n;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      const p = this.pts[i].lerpVectors(a, b, t);
      p.y -= sag * 4 * t * (1 - t);
      if (bow) p.addScaledVector(bow, Math.sin(Math.PI * t));
    }
  }
  update(cam, k = 0.0021) {
    const pos = this.geo.attributes.position.array, n = this.n;
    for (let i = 0; i < n; i++) {
      const p = this.pts[i];
      const p0 = this.pts[Math.max(0, i - 1)], p1 = this.pts[Math.min(n - 1, i + 1)];
      this._t.subVectors(p1, p0);
      this._v.subVectors(cam, p);
      const dist = this._v.length();
      this._s.crossVectors(this._t, this._v).normalize();
      const w = Math.max(0.006, dist * k) * 0.5;
      pos[i * 6] = p.x - this._s.x * w; pos[i * 6 + 1] = p.y - this._s.y * w; pos[i * 6 + 2] = p.z - this._s.z * w;
      pos[i * 6 + 3] = p.x + this._s.x * w; pos[i * 6 + 4] = p.y + this._s.y * w; pos[i * 6 + 5] = p.z + this._s.z * w;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

/** First-person manjha spool (charkhi) + hand, parented to the camera. */
export function createSpool() {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0xc9772c, roughness: 0.7 });
  const darkwood = new THREE.MeshStandardMaterial({ color: 0x8a4a18, roughness: 0.8 });
  const skin = new THREE.MeshStandardMaterial({ color: 0xcf9269, roughness: 0.8 });
  const thread = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.55 });
  const frame = new THREE.Group(); g.add(frame);
  for (const x of [-0.13, 0.13]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.4, 0.035), wood); r.position.set(x, 0.0, 0); frame.add(r); }
  for (const y of [-0.2, 0.2]) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.035, 0.035), wood); b.position.set(0, y, 0); frame.add(b); }
  const diag = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.03), darkwood); diag.rotation.z = 0.5; frame.add(diag);
  const roll = new THREE.Group(); frame.add(roll);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.21, 22), thread); core.rotation.z = Math.PI / 2; roll.add(core);
  for (let i = 0; i < 6; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.004, 4, 24), new THREE.MeshBasicMaterial({ color: 0xcfcac0 })); ring.rotation.y = Math.PI / 2; ring.position.x = -0.09 + i * 0.036; roll.add(ring); }
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.34, 8), darkwood); axle.rotation.z = Math.PI / 2; frame.add(axle);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.26, 10), darkwood); handle.position.set(0.13, -0.28, 0.0); handle.rotation.z = -0.1; frame.add(handle);
  const fist = new THREE.Mesh(new THREE.SphereGeometry(0.07, 14, 10), skin); fist.scale.set(1, 1.15, 1); fist.position.set(0.14, -0.3, 0.02); frame.add(fist);
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.07, 0.8, 12), skin); arm.position.set(0.19, -0.66, 0.12); arm.rotation.set(0.35, 0, 0.28); frame.add(arm);
  const thumb = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), skin); thumb.position.set(0.1, -0.24, 0.07); frame.add(thumb);
  const tip = new THREE.Object3D(); tip.position.set(-0.02, 0.1, -0.02); frame.add(tip);
  frame.rotation.set(0.12, -0.45, -0.05);
  g.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  return { group: g, frame, roll, tip };
}
