export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rad = (d) => (d * Math.PI) / 180;
export const wrapAngle = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 2D value noise in [0,1] */
export function makeNoise(seed = 1) {
  const rnd = mulberry32(seed);
  const p = new Float32Array(256 * 256);
  for (let i = 0; i < p.length; i++) p[i] = rnd();
  const at = (x, y) => p[((y & 255) << 8) | (x & 255)];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    return lerp(lerp(at(xi, yi), at(xi + 1, yi), u), lerp(at(xi, yi + 1), at(xi + 1, yi + 1), u), v);
  };
}

/** heading in radians (0 = north, 90deg = east) -> unit [x, z] on the ground (x east, z south) */
export const headingDir = (h) => [Math.sin(h), -Math.cos(h)];

/** closest points between segments p1-q1 and p2-q2. returns {d, c1:[x,y,z], c2:[x,y,z]} */
export function segSegDist(p1, q1, p2, q2) {
  const d1 = [q1.x - p1.x, q1.y - p1.y, q1.z - p1.z];
  const d2 = [q2.x - p2.x, q2.y - p2.y, q2.z - p2.z];
  const r = [p1.x - p2.x, p1.y - p2.y, p1.z - p2.z];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const a = dot(d1, d1), e = dot(d2, d2), f = dot(d2, r);
  let s, t;
  const EPS = 1e-6;
  if (a <= EPS && e <= EPS) { s = t = 0; }
  else if (a <= EPS) { s = 0; t = clamp(f / e, 0, 1); }
  else {
    const c = dot(d1, r);
    if (e <= EPS) { t = 0; s = clamp(-c / a, 0, 1); }
    else {
      const b = dot(d1, d2);
      const denom = a * e - b * b;
      s = denom > EPS ? clamp((b * f - c * e) / denom, 0, 1) : 0;
      t = (b * s + f) / e;
      if (t < 0) { t = 0; s = clamp(-c / a, 0, 1); }
      else if (t > 1) { t = 1; s = clamp((b - c) / a, 0, 1); }
    }
  }
  const c1 = [p1.x + d1[0] * s, p1.y + d1[1] * s, p1.z + d1[2] * s];
  const c2 = [p2.x + d2[0] * t, p2.y + d2[1] * t, p2.z + d2[2] * t];
  const dx = c1[0] - c2[0], dy = c1[1] - c2[1], dz = c1[2] - c2[2];
  return { d: Math.hypot(dx, dy, dz), c1, c2, s, t };
}
