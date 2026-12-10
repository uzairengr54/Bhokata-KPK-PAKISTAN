import * as THREE from 'three';
import { makeNoise, smoothstep, clamp } from './util.js';

/** Polar mesh: dense near the player, huge radius so the Khyber / Safed Koh ranges reach the horizon. */
export function createTerrain() {
  const noise = makeNoise(7), noise2 = makeNoise(31);
  const R = 60000, rings = 170, segs = 256;

  const heightAt = (x, z) => {
    const d = Math.hypot(x, z), ang = Math.atan2(z, x);
    const west = Math.max(0, Math.cos(ang - Math.PI));        // Khyber range
    const north = Math.max(0, Math.cos(ang + Math.PI / 2));   // Malakand / Swat foothills
    const south = Math.max(0, Math.cos(ang - Math.PI / 2));   // Kohat range
    const dirF = 0.28 + 0.72 * Math.max(west, north * 0.8, south * 0.6);
    const m = smoothstep(6500, 26000, d);
    let a = 0, amp = 1, f = 1 / 8500;
    for (let k = 0; k < 6; k++) { a += amp * (1 - Math.abs(2 * noise(x * f + 31, z * f + 17) - 1)); amp *= 0.5; f *= 2.05; }
    const peaks = m * dirF * Math.pow(a / 1.9, 1.35) * 3900;
    const foothills = smoothstep(3500, 9000, d) * 24 * noise2(x / 700, z / 700);
    return foothills + peaks;
  };

  const pos = new Float32Array((rings + 1) * segs * 3);
  const col = new Float32Array((rings + 1) * segs * 3);
  const idx = [];
  const c = new THREE.Color();
  const grass = [0.33, 0.42, 0.18], dust = [0.55, 0.46, 0.33], city = [0.38, 0.32, 0.26], rock = [0.34, 0.29, 0.27], rock2 = [0.25, 0.22, 0.22];

  for (let i = 0; i <= rings; i++) {
    const r = R * Math.pow(i / rings, 2.3);
    for (let j = 0; j < segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      const y = heightAt(x, z);
      const k = (i * segs + j) * 3;
      pos[k] = x; pos[k + 1] = y - (r < 2400 ? 0.4 : 0); pos[k + 2] = z;
      // colour
      const field = noise(x / 380, z / 380) * 0.6 + noise2(x / 90, z / 90) * 0.4;
      const farm = smoothstep(1700, 3500, r) * (1 - smoothstep(9000, 16000, r));
      let t = field * farm;
      let base = [lerp3(dust[0], grass[0], t), lerp3(dust[1], grass[1], t), lerp3(dust[2], grass[2], t)];
      const cityMix = 1 - smoothstep(900, 2300, r);
      base = base.map((v, n) => v * (1 - cityMix) + city[n] * cityMix);
      const hh = smoothstep(80, 1400, y);
      const rk = noise(x / 1500 + 9, z / 1500 + 4);
      const rc = [lerp3(rock[0], rock2[0], rk), lerp3(rock[1], rock2[1], rk), lerp3(rock[2], rock2[2], rk)];
      base = base.map((v, n) => v * (1 - hh) + rc[n] * hh);
      const snow = smoothstep(2300, 3100, y + noise(x / 900, z / 900) * 500);
      base = base.map((v, n) => v * (1 - snow) + 0.94 * snow);
      c.setRGB(base[0], base[1], base[2], THREE.SRGBColorSpace);
      col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
  }
  for (let i = 0; i < rings; i++) for (let j = 0; j < segs; j++) {
    const a = i * segs + j, b = i * segs + (j + 1) % segs, d = (i + 1) * segs + j, e = (i + 1) * segs + (j + 1) % segs;
    idx.push(a, d, b, b, d, e);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return { mesh, heightAt };
}
const lerp3 = (a, b, t) => a + (b - a) * t;
