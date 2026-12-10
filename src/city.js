import * as THREE from 'three';
import { mulberry32 } from './util.js';
import { makeFacadeAtlas } from './textures.js';

const PALETTE = [0xd9967a, 0xe3b995, 0xeadcc0, 0xc2694f, 0xd8d0c2, 0xa9c0ae, 0xe6aaa4, 0xd6a56a, 0xcf8a8a, 0xb7c7d6];

/** Facade material: instanced boxes, textured in WORLD space so one atlas gives windows/shops on any building size. */
export function createFacadeMaterial() {
  const atlas = makeFacadeAtlas();
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, metalness: 0 });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.atlas = { value: atlas };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN; varying float vSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 wpos = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
        vWP = wpos.xyz; vWN = normalize(mat3(instanceMatrix) * normal);
        vSeed = fract(sin(instanceMatrix[3].x * 0.131 + instanceMatrix[3].z * 0.713) * 437.58);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; varying float vSeed; uniform sampler2D atlas;
        float hash21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }`)
      .replace('#include <map_fragment>', `
        {
          vec3 nn = normalize(vWN);
          if (nn.y > 0.5) {
            float a = hash21(floor(vWP.xz * 1.3)); float b = hash21(floor(vWP.xz * 7.0));
            diffuseColor.rgb = vec3(0.60, 0.57, 0.53) * (0.86 + 0.12 * a + 0.06 * b);
          } else if (nn.y < -0.5) {
            diffuseColor.rgb *= 0.4;
          } else {
            vec2 tang = vec2(-nn.z, nn.x);
            vec2 g = vec2(dot(vWP.xz, tang) / 3.1, vWP.y / 3.2);
            vec2 cell = floor(g); vec2 f = fract(g);
            float r = hash21(cell + vec2(vSeed * 91.0, vSeed * 37.0));
            float variant = floor(r * 3.0);
            if (cell.y < 0.5) variant = (r < 0.85) ? 3.0 : 2.0;
            vec2 off = vec2(mod(variant, 2.0), floor(variant / 2.0)) * 0.5;
            vec2 uv = off + 0.006 + f * 0.488;
            vec3 t = texture2D(atlas, uv).rgb;
            float ao = 0.52 + 0.48 * smoothstep(0.0, 10.0, vWP.y);
            diffuseColor.rgb *= t * ao;
          }
        }`);
  };
  return mat;
}

export function createCity({ spots, rects, noGoCircles = [] }) {
  const rnd = mulberry32(2026);
  const list = [];
  const R1 = 850, R2 = 2000, cs = 17;
  const blocked = (x, z, pad) => rects.some((r) => Math.abs(x - r.x) < r.hx + pad && Math.abs(z - r.z) < r.hz + pad);

  const push = (x, z, w, d, h, rot, dense) => {
    for (const s of spots) {
      const dd = Math.hypot(x - s.x, z - s.z);
      if (dd < 11 + Math.max(w, d) * 0.5) return;
      if (dd < 45) h = Math.min(h, s.roofH - 3.2);
    }
    if (blocked(x, z, Math.max(w, d) * 0.55 + 3)) return;
    list.push({ x, z, w, d, h, rot, dense });
  };

  const gmax = Math.ceil(R1 / cs);
  for (let gx = -gmax; gx <= gmax; gx++) for (let gz = -gmax; gz <= gmax; gz++) {
    let x = gx * cs, z = gz * cs;
    const dist = Math.hypot(x, z);
    if (dist > R1) continue;
    if (((gx % 8) + 8) % 8 === 0 || ((gz % 10) + 10) % 10 === 0) continue;
    if (rnd() < 0.05) continue;
    x += (rnd() - 0.5) * 3; z += (rnd() - 0.5) * 3;
    const w = 11.5 + rnd() * 3.5, d = 11.5 + rnd() * 3.5;
    let floors = 2 + Math.floor(rnd() * 3);
    if (dist < 450 && rnd() < 0.3) floors++;
    if (dist > 650 && rnd() < 0.5) floors = Math.max(2, floors - 1);
    const h = floors * 3.2 + 0.4 + rnd() * 0.6;
    push(x, z, w, d, h, rnd() < 0.4 ? (rnd() - 0.5) * 0.25 : 0, true);
  }
  // outer sprawl
  const cs2 = 34, g2 = Math.ceil(R2 / cs2);
  for (let gx = -g2; gx <= g2; gx++) for (let gz = -g2; gz <= g2; gz++) {
    const x = gx * cs2 + (rnd() - 0.5) * 12, z = gz * cs2 + (rnd() - 0.5) * 12;
    const dist = Math.hypot(x, z);
    if (dist <= R1 || dist > R2 || rnd() < 0.45) continue;
    push(x, z, 14 + rnd() * 10, 14 + rnd() * 10, 4 + rnd() * 6, (rnd() - 0.5) * 0.8, false);
  }

  // ---- instanced meshes
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const mat = createFacadeMaterial();
  const heroCount = spots.length;
  const buildings = new THREE.InstancedMesh(box, mat, list.length + heroCount);
  buildings.castShadow = true; buildings.receiveShadow = true;
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), scl = new THREE.Vector3(), col = new THREE.Color(), yAxis = new THREE.Vector3(0, 1, 0);
  const roofs = [];
  list.forEach((b, i) => {
    q.setFromAxisAngle(yAxis, b.rot); pos.set(b.x, 0, b.z); scl.set(b.w, b.h, b.d);
    m.compose(pos, q, scl); buildings.setMatrixAt(i, m);
    col.setHex(PALETTE[Math.floor(rnd() * PALETTE.length)]);
    col.offsetHSL((rnd() - 0.5) * 0.02, (rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.10);
    buildings.setColorAt(i, col);
    if (b.dense) roofs.push({ x: b.x, z: b.z, h: b.h });
  });
  spots.forEach((s, k) => {
    const i = list.length + k;
    q.setFromAxisAngle(yAxis, -s.heading * Math.PI / 180); pos.set(s.x, 0, s.z); scl.set(12, s.roofH, 12);
    m.compose(pos, q, scl); buildings.setMatrixAt(i, m);
    col.setHex(s.wall); buildings.setColorAt(i, col);
  });
  buildings.instanceMatrix.needsUpdate = true; buildings.instanceColor.needsUpdate = true;
  buildings.computeBoundingSphere();

  // rooftop clutter: water tanks + stair rooms
  const tanks = [], mumties = [];
  list.forEach((b) => {
    if (!b.dense) return;
    if (rnd() < 0.38) tanks.push({ x: b.x + (rnd() - 0.5) * b.w * 0.5, z: b.z + (rnd() - 0.5) * b.d * 0.5, y: b.h });
    if (rnd() < 0.26) mumties.push({ x: b.x + (rnd() - 0.5) * b.w * 0.4, z: b.z + (rnd() - 0.5) * b.d * 0.4, y: b.h, c: rnd() });
  });
  const tankGeo = new THREE.CylinderGeometry(0.62, 0.7, 1.25, 10); tankGeo.translate(0, 0.62 + 0.35, 0);
  const tankMesh = new THREE.InstancedMesh(tankGeo, new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.45 }), tanks.length);
  tankMesh.castShadow = true;
  tanks.forEach((t, i) => { m.compose(pos.set(t.x, t.y, t.z), q.identity(), scl.set(1, 1, 1)); tankMesh.setMatrixAt(i, m); });
  const mum = new THREE.InstancedMesh(box, mat, mumties.length);
  mum.castShadow = true; mum.receiveShadow = true;
  mumties.forEach((t, i) => {
    m.compose(pos.set(t.x, t.y, t.z), q.identity(), scl.set(2.6, 2.5, 2.6)); mum.setMatrixAt(i, m);
    col.setHex(PALETTE[Math.floor(t.c * PALETTE.length)]); mum.setColorAt(i, col);
  });
  mum.instanceColor && (mum.instanceColor.needsUpdate = true);

  const group = new THREE.Group();
  group.add(buildings, tankMesh, mum);
  return { group, list, roofs, mat };
}
