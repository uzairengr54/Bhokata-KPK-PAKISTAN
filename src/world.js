import * as THREE from 'three';
import { createSky } from './sky.js';
import { createTerrain } from './terrain.js';
import { createCity } from './city.js';
import { buildMosque, buildClockTower, buildFort, buildGorKhatri, buildHeroRoof, makeFlag, setFlagTime } from './landmarks.js';
import { createPigeons, createAmbientKites, createClouds, createBunting } from './props.js';
import { SPOTS, LANDMARKS } from './spots.js';
import { mulberry32 } from './util.js';

export const SUN_DIR = new THREE.Vector3(-0.86, 0.30, 0.26).normalize(); // low winter sun in the WSW

export function createWorld(scene, renderer) {
  scene.background = new THREE.Color(0xd9b79a);
  scene.fog = new THREE.FogExp2(0xd2b0a0, 0.0001);

  const sky = createSky(SUN_DIR); scene.add(sky);
  scene.add(createClouds(SUN_DIR));

  const hemi = new THREE.HemisphereLight(0xb4ccff, 0xc09a76, 1.6); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffcf9a, 3.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -150; sc.right = 150; sc.top = 150; sc.bottom = -150; sc.near = 10; sc.far = 900;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.5;
  scene.add(sun, sun.target);

  const terrain = createTerrain(); scene.add(terrain.mesh);

  const rects = [
    { x: LANDMARKS.mosque.x + 14, z: LANDMARKS.mosque.z, hx: 44, hz: 34 },
    { x: LANDMARKS.clock.x, z: LANDMARKS.clock.z, hx: 12, hz: 12 },
    { x: LANDMARKS.fort.x, z: LANDMARKS.fort.z, hx: LANDMARKS.fort.hx + 14, hz: LANDMARKS.fort.hz + 14 },
    { x: LANDMARKS.gor.x, z: LANDMARKS.gor.z, hx: 52, hz: 44 },
  ];
  const city = createCity({ spots: SPOTS, rects }); scene.add(city.group);

  // landmarks
  const mosque = buildMosque(); mosque.position.set(LANDMARKS.mosque.x, 0, LANDMARKS.mosque.z); scene.add(mosque);
  const clock = buildClockTower(); clock.position.set(LANDMARKS.clock.x, 0, LANDMARKS.clock.z); scene.add(clock);
  const fort = buildFort(); fort.position.set(LANDMARKS.fort.x, 0, LANDMARKS.fort.z); scene.add(fort);
  const fortFlag = makeFlag(3.4); fortFlag.position.set(LANDMARKS.fort.x, 38, LANDMARKS.fort.z); fortFlag.position.y = 36; scene.add(fortFlag);
  const gor = buildGorKhatri(); gor.position.set(LANDMARKS.gor.x, 0, LANDMARKS.gor.z); scene.add(gor);

  // heroes
  const heroes = {};
  SPOTS.forEach((s) => { const h = buildHeroRoof(s); heroes[s.id] = h; scene.add(h); });

  // flags on random roofs near spots
  const rnd = mulberry32(31);
  const near = city.roofs.filter((r) => SPOTS.some((s) => Math.hypot(r.x - s.x, r.z - s.z) < 220));
  for (let i = 0; i < 70 && near.length; i++) {
    const r = near[Math.floor(rnd() * near.length)];
    const f = makeFlag(0.8 + rnd() * 0.5); f.position.set(r.x + (rnd() - 0.5) * 8, r.h, r.z + (rnd() - 0.5) * 8); f.rotation.y = rnd() * 0.5 - 0.25; scene.add(f);
  }
  scene.add(createBunting(city.roofs, SPOTS));

  const pigeons = createPigeons(); scene.add(pigeons.mesh);
  const ambient = createAmbientKites(); scene.add(ambient.group);

  const world = {
    sunDir: SUN_DIR, roofs: city.roofs, spots: SPOTS, heightAt: terrain.heightAt, clockTex: clock.userData.clockTex,
    setSpot(spot) {
      pigeons.setCenter(spot.x, spot.z, spot.heading * Math.PI / 180);
      ambient.setCenter(spot.x, spot.z);
      world.spot = spot;
    },
    update(t, camera) {
      setFlagTime(t);
      pigeons.update(t);
      ambient.update(t, camera.position);
      sky.position.copy(camera.position);
      // keep the shadow frustum around the player
      const cp = camera.position;
      sun.target.position.set(cp.x, 8, cp.z); sun.target.updateMatrixWorld();
      sun.position.set(cp.x + SUN_DIR.x * 450, 8 + SUN_DIR.y * 450, cp.z + SUN_DIR.z * 450);
      if (Math.floor(t) % 15 === 0 && !world._clk) { world._clk = true; world.clockTex.userData.draw(); }
      if (Math.floor(t) % 15 !== 0) world._clk = false;
    },
  };
  return world;
}
