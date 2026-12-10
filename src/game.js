import * as THREE from 'three';
import { CONFIG } from './config.js';
import { KiteMesh, Ribbon, KITE_STYLES } from './kites.js';
import { clamp, lerp, wrapAngle, segSegDist, rad, mulberry32 } from './util.js';

const V = () => new THREE.Vector3();
const CUT_RATE = 0.27;       // integrity lost per second per unit of opposing power
const CONTACT_DIST = 2.2;    // metres between two lines that counts as "crossed"

class Sparks {
  constructor(scene) {
    this.N = 260; this.pos = new Float32Array(this.N * 3); this.vel = new Float32Array(this.N * 3); this.life = new Float32Array(this.N);
    this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    this.pts = new THREE.Points(this.geo, new THREE.PointsMaterial({ color: 0xffd27a, size: 0.55, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.pts.frustumCulled = false; scene.add(this.pts); this.i = 0;
    for (let k = 0; k < this.N; k++) this.pos[k * 3 + 1] = -9999;
  }
  emit(p, n = 4) {
    for (let k = 0; k < n; k++) {
      const i = this.i++ % this.N;
      this.pos.set(p, i * 3);
      this.vel[i * 3] = (Math.random() - 0.5) * 7; this.vel[i * 3 + 1] = Math.random() * 5 - 1; this.vel[i * 3 + 2] = (Math.random() - 0.5) * 7;
      this.life[i] = 0.35 + Math.random() * 0.5;
    }
  }
  update(dt) {
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) { this.pos[i * 3 + 1] = -9999; continue; }
      this.life[i] -= dt; this.vel[i * 3 + 1] -= 9 * dt;
      this.pos[i * 3] += this.vel[i * 3] * dt; this.pos[i * 3 + 1] += this.vel[i * 3 + 1] * dt; this.pos[i * 3 + 2] += this.vel[i * 3 + 2] * dt;
    }
    this.geo.attributes.position.needsUpdate = true;
  }
}

class Actor {
  constructor(def, isPlayer, scene, styleIdx) {
    Object.assign(this, { name: def.name, flag: def.flag, color: def.color, skill: def.skill ?? 0.8, isPlayer });
    this.pos = V(); this.vel = V(); this.dir = V(); this.H = V();
    this.L = 100; this.Ldes = 100; this.integrity = 1; this.pull = 0; this.stamina = 1; this.exhausted = false;
    this.points = 0; this.cuts = 0; this.state = 'flying'; this.timer = 0;
    this.target = null; this.retarget = 0; this.targetT = 0.7; this.pullT = 0; this.pullOn = false;
    this.seed = Math.random() * 100; this.styleIdx = styleIdx;
    this.mesh = new KiteMesh(styleIdx, isPlayer ? 1.0 : 1.0); scene.add(this.mesh);
    const lc = new THREE.Color(isPlayer ? '#ffffff' : def.color).lerp(new THREE.Color('#ffffff'), isPlayer ? 0 : 0.55);
    this.ribbon = new Ribbon(24, lc.getHex(), isPlayer ? 1 : 0.85); scene.add(this.ribbon.mesh);
    this.fallVel = V(); this.spin = 0;
  }
  dispose(scene) { scene.remove(this.mesh); scene.remove(this.ribbon.mesh); }
}

export class Game {
  constructor({ scene, camera, world, ui, audio, controls, spool }) {
    Object.assign(this, { scene, camera, world, ui, audio, controls, spool });
    this.actors = []; this.sparks = new Sparks(scene); this.state = 'idle'; this.t = 0; this.time = 0;
    this.windKmh = CONFIG.windKmh; this.windDir = V(); this.windHeading = 0; this.contactMap = new Map();
    this._v = V(); this._v2 = V(); this._hudT = 0; this.sawing = false; this.lastLine = 100;
  }

  start(spot) {
    this.actors.forEach((a) => a.dispose(this.scene)); this.actors = [];
    this.spot = spot; this.world.setSpot(spot);
    this.windHeading = rad(spot.heading);
    this.windDir.set(Math.sin(this.windHeading), 0, -Math.cos(this.windHeading));
    this.time = 0; this.state = 'playing'; this.winner = null;
    const eye = new THREE.Vector3(spot.x, spot.roofH + 1.55, spot.z); this.eye = eye;
    this.handPos = new THREE.Vector3(spot.x, spot.roofH + 1.2, spot.z);

    const player = new Actor({ name: 'You', flag: 'PK', color: '#4d8bff' }, true, this.scene, 0);
    player.H = this.handPos; player.L = 130; player.Ldes = 130; player.dir.set(this.windDir.x * 0.75, 0.66, this.windDir.z * 0.75).normalize();
    player.pos.copy(player.H).addScaledVector(player.dir, player.L);
    this.actors.push(player);

    // rival anchors on nearby rooftops
    const f = [Math.sin(this.windHeading), -Math.cos(this.windHeading)], r = [Math.cos(this.windHeading), Math.sin(this.windHeading)];
    const rnd = mulberry32(Math.floor(Math.random() * 1e9));
    const cand = this.world.roofs.filter((b) => {
      const dx = b.x - spot.x, dz = b.z - spot.z, fw = dx * f[0] + dz * f[1], lat = dx * r[0] + dz * r[1];
      return fw > -50 && fw < 70 && Math.abs(lat) < 200 && Math.hypot(dx, dz) > 35 && b.h >= 8;
    });
    const chosen = [];
    for (let tries = 0; tries < 400 && chosen.length < CONFIG.rivals.length; tries++) {
      const b = cand[Math.floor(rnd() * cand.length)]; if (!b) break;
      if (chosen.every((c) => Math.hypot(c.x - b.x, c.z - b.z) > 38)) chosen.push(b);
    }
    CONFIG.rivals.forEach((def, i) => {
      const a = new Actor(def, false, this.scene, (i * 2 + 1 + Math.floor(rnd() * 3)) % KITE_STYLES.length);
      const b = chosen[i] || { x: spot.x + (i - 2) * 40, z: spot.z + 40, h: 12 };
      a.H = new THREE.Vector3(b.x, b.h + 1.4, b.z);
      const az = this.windHeading + (rnd() - 0.5) * 1.5, el = rad(28 + rnd() * 24);
      a.dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
      a.L = a.Ldes = 90 + rnd() * 120; a.pos.copy(a.H).addScaledVector(a.dir, a.L); a.retarget = 1 + rnd() * 3;
      this.actors.push(a);
    });
    this.ui.buildTags(this.actors); this.ui.updateBoard(this.actors);
    this.ui.setCut(false);
  }

  /* -------------------------------------------------- per frame */
  update(dt, t) {
    this.t = t;
    const c = this.controls;
    // wind with gusts
    this.windKmh = CONFIG.windKmh * (1 + 0.20 * Math.sin(t * 0.31) + 0.12 * Math.sin(t * 1.13 + 1.7) + 0.05 * Math.sin(t * 3.1));
    this.gust = this.windKmh / CONFIG.windKmh;
    if (this.state === 'playing') this.time += dt;

    const player = this.actors[0];
    this.updateCamera(dt, t, player);

    for (const a of this.actors) {
      if (a.state === 'flying') this.updateFlying(a, dt, t, a === player);
      else this.updateFalling(a, dt, t, a === player);
    }
    if (this.state === 'playing') this.resolveContacts(dt);
    this.render(dt, t);
    this.sparks.update(dt);

    // HUD
    this._hudT -= dt;
    if (this._hudT <= 0) {
      this._hudT = 0.12;
      this.ui.setTime(this.time);
      this.ui.setStats(player.state === 'flying' ? player.pos.y : 0, this.windKmh, player.L);
      this.ui.setStamina(player.stamina);
    }
    const anyPull = c.pull || c.pullBtn;
    this.audio.update(this.windKmh, player.vel.length(), anyPull && player.state === 'flying', this.sawing);
  }

  updateCamera(dt, t, player) {
    const c = this.controls, cam = this.camera;
    cam.position.copy(this.eye);
    const sway = 0.0035 * this.gust;
    cam.rotation.order = 'YXZ';
    cam.rotation.y = c.yaw + Math.sin(t * 0.9) * sway; cam.rotation.x = clamp(c.pitch, -1.2, 1.45) + Math.sin(t * 1.3) * sway * 0.6; cam.rotation.z = 0;
    cam.updateMatrixWorld(true);
  }

  aimDirection() {
    const c = this.controls;
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
    const az = Math.atan2(fx, -fz);
    const d = clamp(wrapAngle(az - this.windHeading), -rad(78), rad(78));
    const el = clamp(c.pitch + 0.30, rad(14), rad(76));
    const h = this.windHeading + d;
    return this._v.set(Math.sin(h) * Math.cos(el), Math.sin(el), -Math.cos(h) * Math.cos(el));
  }

  updateFlying(a, dt, t, isP) {
    const c = this.controls;
    let pullOn = false;
    if (isP) {
      const want = this.aimDirection();
      a.dir.lerp(want, 1 - Math.exp(-dt * 3.2)).normalize();
      const dheel = c.dheel || c.dheelBtn;
      const wantPull = (c.pull || c.pullBtn) && !dheel;
      if (a.exhausted && a.stamina > 0.3) a.exhausted = false;
      if (a.stamina <= 0.02) a.exhausted = true;
      pullOn = wantPull && !a.exhausted;
      if (wantPull) a.stamina = Math.max(0, a.stamina - 0.33 * dt); else a.stamina = Math.min(1, a.stamina + 0.2 * dt);
      const pullTarget = wantPull ? (a.exhausted ? 0.3 : 1) : 0;
      a.pull += (pullTarget - a.pull) * Math.min(1, dt * 9);
      if (wantPull) a.L = Math.max(CONFIG.lineMin, a.L - 9 * dt);
      if (dheel) a.L = Math.min(CONFIG.lineMax, a.L + 18 * dt);
      a.Ldes = a.L;
    } else {
      this.aiThink(a, dt, t);
    }
    // dynamics: spring toward the point on the sphere of radius L
    const gust = this.gust, s = a.seed;
    const desired = this._v2.copy(a.H).addScaledVector(a.dir, a.L);
    desired.x += Math.sin(t * 1.7 + s) * 1.3 * gust + Math.sin(t * 0.55 + s * 2) * 1.8;
    desired.y += Math.sin(t * 1.3 + s * 3) * 1.1 * gust;
    desired.z += Math.cos(t * 1.5 + s) * 1.3 * gust + Math.cos(t * 0.5 + s) * 1.8;
    if (isP && a.pull > 0.1) desired.addScaledVector(this.windDir, -2.5 * a.pull);
    const k = isP ? 7.5 : 3.0, damp = isP ? 4.2 : 3.0;
    const acc = this._v.copy(desired).sub(a.pos).multiplyScalar(k).addScaledVector(a.vel, -damp);
    a.vel.addScaledVector(acc, dt); a.pos.addScaledVector(a.vel, dt);
    // taut line limit
    const off = this._v.copy(a.pos).sub(a.H), len = off.length();
    if (len > a.L) { a.pos.copy(a.H).addScaledVector(off, a.L / len); const vr = a.vel.dot(off) / len; if (vr > 0) a.vel.addScaledVector(off, -vr / len); }
    if (a.pos.y < a.H.y + 5) a.pos.y = a.H.y + 5;

    if (!isP) { // AI pulling pattern
      a.pullT -= dt;
      if (a.pullT <= 0) { a.pullT = 0.6 + Math.random() * 1.0; a.pullOn = Math.random() < 0.35 + a.skill * 0.45; }
      const inContact = a.inContact;
      const tgt = inContact && a.pullOn ? 1 : 0;
      a.pull += (tgt - a.pull) * Math.min(1, dt * 6);
    }
    a.inContact = false;
    this.poseKite(a, t);
  }

  aiThink(a, dt, t) {
    a.retarget -= dt;
    if (a.retarget <= 0 || (a.target && a.target.state !== 'flying')) {
      a.retarget = 3 + Math.random() * 4.5;
      const others = this.actors.filter((o) => o !== a && o.state === 'flying');
      if (others.length) {
        const player = this.actors[0];
        a.target = (player.state === 'flying' && Math.random() < 0.38) ? player : others[Math.floor(Math.random() * others.length)];
        a.targetT = 0.45 + Math.random() * 0.5;
      }
    }
    const tg = a.target;
    if (tg && tg.state === 'flying') {
      const p = this._v2.lerpVectors(tg.H, tg.pos, a.targetT); p.y += 0.6;
      const to = p.sub(a.H); let dist = to.length(); to.divideScalar(dist || 1);
      let el = Math.asin(clamp(to.y, -1, 1)), az = Math.atan2(to.x, -to.z);
      el = clamp(el, rad(16), rad(70));
      const d = clamp(wrapAngle(az - this.windHeading), -rad(88), rad(88)); az = this.windHeading + d;
      const want = this._v.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
      a.dir.lerp(want, 1 - Math.exp(-dt * (0.55 + a.skill * 0.7))).normalize();
      a.Ldes = clamp(dist, 45, CONFIG.lineMax - 20);
    } else {
      a.Ldes = clamp(a.Ldes + Math.sin(t * 0.3 + a.seed) * 2 * dt, 60, 240);
    }
    a.L += clamp(a.Ldes - a.L, -14 * dt, 14 * dt);
  }

  poseKite(a, t) {
    const m = a.mesh; m.visible = true;
    m.position.copy(a.pos); m.lookAt(a.H.x, a.H.y, a.H.z);
    const sp = a.vel.length(); const lat = a.vel.x * this.windDir.z - a.vel.z * this.windDir.x;
    const roll = clamp(lat * 0.06, -0.55, 0.55) + Math.sin(t * 2.3 + a.seed) * 0.07 * this.gust;
    m.rotateX(-0.28 + Math.sin(t * 1.9 + a.seed) * 0.05); m.rotateZ(roll);
    m.animate(t, sp, roll);
  }

  updateFalling(a, dt, t, isP) {
    if (a.state === 'respawn') {
      a.timer += dt;
      if (a.timer > CONFIG.respawnSeconds && this.state === 'playing') this.respawn(a, isP);
      return;
    }
    a.timer += dt;
    // drift with the wind while sinking
    a.fallVel.x += (this.windDir.x * 5 - a.fallVel.x) * dt * 0.7; a.fallVel.z += (this.windDir.z * 5 - a.fallVel.z) * dt * 0.7;
    a.fallVel.y = Math.max(-4.5, a.fallVel.y - 4 * dt);
    a.pos.addScaledVector(a.fallVel, dt); a.pos.y += Math.sin(t * 6 + a.seed) * 0.04;
    a.spin += dt * 3;
    const m = a.mesh; m.position.copy(a.pos); m.rotation.set(Math.sin(a.spin) * 0.9, a.spin * 0.6, Math.cos(a.spin * 1.3) * 1.2); m.animate(t, 6, 0);
    // trailing line: chain behind the kite
    const pts = a.ribbon.pts; pts[0].copy(a.pos);
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i], q = pts[i - 1];
      p.y -= 3 * dt; p.x += (this.windDir.x * 2) * dt; p.z += (this.windDir.z * 2) * dt;
      const d = this._v.copy(p).sub(q); const l = d.length() || 1; p.copy(q).addScaledVector(d, 1.0 / l);
    }
    if (a.pos.y < 2.5 || a.timer > 9) { a.state = 'respawn'; a.timer = Math.max(0, CONFIG.respawnSeconds - 1.2); m.visible = false; a.ribbon.mesh.visible = false; this.ui.updateBoard(this.actors); }
  }

  respawn(a, isP) {
    a.state = 'flying'; a.integrity = 1; a.timer = 0; a.L = a.Ldes = isP ? 60 : 70; a.stamina = 1; a.exhausted = false;
    a.dir.set(this.windDir.x * 0.6, 0.8, this.windDir.z * 0.6).normalize();
    a.pos.copy(a.H).addScaledVector(a.dir, 12); a.vel.set(0, 6, 0); a.target = null; a.retarget = 1.5;
    if (!isP) { a.mesh.removeFromParent(); a.mesh = new KiteMesh(Math.floor(Math.random() * KITE_STYLES.length)); this.scene.add(a.mesh); }
    a.mesh.visible = true; a.ribbon.mesh.visible = true;
    this.ui.updateBoard(this.actors);
    if (isP) this.ui.feed('Relaunched', 'new kite is up — fly!', '#9fd0ff');
  }

  /* -------------------------------------------------- line fights */
  power(a) { return a.isPlayer ? 0.9 + 1.7 * a.pull : 0.7 + 0.5 * a.skill + 1.0 * a.pull * a.skill; }

  resolveContacts(dt) {
    const fl = this.actors.filter((a) => a.state === 'flying');
    let playerContact = null; this.sawing = false;
    for (let i = 0; i < fl.length; i++) for (let j = i + 1; j < fl.length; j++) {
      const A = fl[i], B = fl[j];
      const r = segSegDist(A.H, A.pos, B.H, B.pos);
      if (r.d > CONTACT_DIST) continue;
      A.inContact = B.inContact = true;
      const pA = this.power(A), pB = this.power(B);
      A.integrity -= dt * CUT_RATE * pB; B.integrity -= dt * CUT_RATE * pA;
      this._v.set(r.c1[0], r.c1[1], r.c1[2]);
      if (Math.random() < 0.7) this.sparks.emit(this._v, 2);
      if (A.isPlayer || B.isPlayer) { playerContact = A.isPlayer ? B : A; this.sawing = true; }
      if (A.integrity <= 0 && B.integrity <= 0) { if (pA >= pB) this.cut(B, A); else this.cut(A, B); }
      else if (A.integrity <= 0) this.cut(A, B);
      else if (B.integrity <= 0) this.cut(B, A);
    }
    for (const a of fl) if (!a.inContact && a.state === 'flying') a.integrity = Math.min(1, a.integrity + dt * 0.25);
    const p = this.actors[0];
    if (playerContact && p.state === 'flying') this.ui.setCut(true, p.integrity, playerContact.integrity); else this.ui.setCut(false);
    if (this.sawing && Math.random() < 0.15) this.audio.spark();
  }

  cut(loser, winner) {
    if (loser.state !== 'flying') return;
    loser.state = 'falling'; loser.timer = 0; loser.fallVel.copy(loser.vel).multiplyScalar(0.4); loser.fallVel.y = 1;
    loser.integrity = 1;
    const pts = loser.ribbon.pts; for (let i = 0; i < pts.length; i++) pts[i].copy(loser.pos).addScaledVector(this.windDir, -i * 0.5);
    winner.cuts++; winner.points += CONFIG.pointsPerCut;
    this.ui.updateBoard(this.actors); this.ui.setCut(false);
    this.sparks.emit(loser.pos, 30);
    if (winner.isPlayer) {
      this.ui.banner('BO KATA!', `بو کاٹا! · you cut ${loser.name}'s kite`); this.audio.snap(); this.audio.dhol(); this.audio.speak('Bo Kata!');
      this.ui.feed('✂', `You cut <b>${loser.name}</b>`, '#7cf2a2');
      if (Math.random() < 0.7) setTimeout(() => this.ui.feed(loser.name, this.pick(CONFIG.chatReplies), loser.color), 900);
    } else if (loser.isPlayer) {
      this.ui.banner('KITE CUT!', `${winner.name} cut your line — relaunching…`, true); this.audio.lose();
      this.ui.feed('✂', `${winner.name} cut your line`, '#ff8a80');
      if (Math.random() < 0.7) setTimeout(() => this.ui.feed(winner.name, 'Bo Kata! ✂', winner.color), 600);
    } else { this.ui.feed(winner.name, `cut ${loser.name}`, winner.color); }
    if (winner.cuts >= CONFIG.cutsToWin && this.state === 'playing') {
      this.state = 'ended'; this.winner = winner;
      setTimeout(() => this.onEnd && this.onEnd(this.actors, winner), 1800);
    }
  }
  pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  chat(msg) {
    this.ui.feed('You', msg, '#4d8bff'); this.audio.click();
    const rivals = this.actors.slice(1);
    if (rivals.length && Math.random() < 0.65) { const r = this.pick(rivals); setTimeout(() => this.ui.feed(r.name, this.pick(CONFIG.chatReplies), r.color), 700 + Math.random() * 900); }
  }

  /* -------------------------------------------------- drawing */
  render(dt, t) {
    const cam = this.camera.position;
    const player = this.actors[0];
    // spool animation + string start
    const c = this.controls, pulling = c.pull || c.pullBtn, letting = c.dheel || c.dheelBtn;
    const dL = (player.L - this.lastLine) / Math.max(dt, 1e-3); this.lastLine = player.L;
    const sp = this.spool;
    sp.roll.rotation.x += (letting ? 9 : 0) * dt - dL * 0.02 * dt * 60 * 0.15;
    const f = sp.frame;
    const wob = Math.sin(t * 7) * 0.004 * this.gust;
    f.position.set(0 + wob, (pulling ? 0.04 : 0), pulling ? 0.1 : (letting ? -0.02 : 0));
    f.rotation.set(0.12 + (pulling ? -0.32 : 0) + Math.sin(t * 1.4) * 0.01, -0.45 + (pulling ? 0.06 : 0), -0.05 + wob * 3);
    this.camera.updateMatrixWorld(true);
    const tip = this._v.setScalar(0); sp.tip.getWorldPosition(tip);

    for (const a of this.actors) {
      const rb = a.ribbon;
      if (a.state === 'flying') {
        rb.mesh.visible = true;
        const start = a.isPlayer ? tip : a.H;
        const tension = clamp(0.45 + a.pull * 0.45 + (this.gust - 1) * 0.5, 0.15, 1);
        const sag = a.L * 0.02 * (1.15 - tension) * (a.isPlayer ? 1 : 0.8);
        const bow = this._v2.copy(this.windDir).multiplyScalar(-a.L * 0.012);
        rb.setLine(start, a.pos, sag, bow);
        rb.mat.opacity = a.inContact ? 1 : (a.isPlayer ? 0.95 : 0.8);
      } else if (a.state === 'falling') rb.mesh.visible = true;
      if (a.state !== 'respawn') rb.update(cam, a.isPlayer ? 0.0022 : 0.0020);
    }
    // UI overlays
    const W = innerWidth, H = innerHeight;
    this.ui.updateTags(this.actors, this.camera, W, H, this._v);
  }
}
