import * as THREE from 'three';
import './style.css';
import { createWorld, SUN_DIR } from './world.js';
import { createSpool } from './kites.js';
import { Game } from './game.js';
import { UI } from './ui.js';
import { GameAudio } from './audio.js';
import { CONFIG } from './config.js';
import { clamp } from './util.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
let pixelRatio = Math.min(devicePixelRatio || 1, 1.75);
renderer.setPixelRatio(pixelRatio);
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.12, 80000);
camera.rotation.order = 'YXZ';
scene.add(camera);

const world = createWorld(scene, renderer);
const spool = createSpool();
spool.group.position.set(0.44, -0.42, -0.95); spool.group.scale.setScalar(0.72); camera.add(spool.group);
const handLight = new THREE.PointLight(0xfff0d8, 0.8, 3); handLight.position.set(0.2, 0.2, -0.3); camera.add(handLight);

const ui = new UI();
const audio = new GameAudio();
const controls = { yaw: 0, pitch: 0.3, pull: false, dheel: false, pullBtn: false, dheelBtn: false };
const game = new Game({ scene, camera, world, ui, audio, controls, spool });
let mode = 'menu';           // menu | playing | paused | ended
let touchMode = matchMedia('(pointer: coarse)').matches;

// idle camera behind the menu: slow pan over the first rooftop
function placeMenuCamera() {
  const s = ui.selected; world.setSpot(s);
  camera.position.set(s.x, s.roofH + 1.55, s.z);
}
placeMenuCamera();
ui.showMenu();

/* ------------------------------------------------ flow */
function startGame() {
  audio.init(); audio.setEnabled(audio.enabled);
  const spot = ui.selected;
  controls.yaw = -spot.heading * Math.PI / 180; controls.pitch = 0.3;
  game.start(spot);
  ui.showHUD(spot); mode = 'playing';
  ui.tip(touchMode ? 'Drag to aim · hold KHENCH to saw rival lines' : 'Aim with mouse · hold KHENCH (W) to saw rival lines');
  lockPointer();
}
function lockPointer() { if (touchMode) return; try { const p = canvas.requestPointerLock && canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ } }
function pause() { if (mode !== 'playing') return; mode = 'paused'; ui.setPaused(true); if (document.pointerLockElement) document.exitPointerLock(); }
function resume() { ui.setPaused(false); mode = 'playing'; lockPointer(); }
game.onEnd = (actors, winner) => { mode = 'ended'; if (document.pointerLockElement) document.exitPointerLock(); ui.showEnd(actors, winner); };

document.getElementById('btnPlay').onclick = startGame;
document.getElementById('btnAgain').onclick = startGame;
document.getElementById('btnResume').onclick = resume;
const toMenu = () => { mode = 'menu'; if (document.pointerLockElement) document.exitPointerLock(); ui.showMenu(); placeMenuCamera(); };
document.getElementById('btnMenu').onclick = toMenu; document.getElementById('btnMenu2').onclick = toMenu;
document.getElementById('btnPause').onclick = pause;
document.getElementById('btnMute').onclick = (e) => { audio.init(); audio.setEnabled(!audio.enabled); e.currentTarget.textContent = audio.enabled ? '🔊 Sound' : '🔇 Muted'; };
document.getElementById('btnChat').onclick = () => document.getElementById('chat').classList.toggle('hidden');
document.querySelectorAll('#chat button').forEach((b) => (b.onclick = () => game.chat(b.dataset.msg)));
document.getElementById('btnPhoto').onclick = photo;
function photo() {
  renderer.render(scene, camera);
  const a = document.createElement('a'); a.download = `bhokata-peshawar-${Date.now()}.png`; a.href = canvas.toDataURL('image/png'); a.click();
  ui.feed('📷', 'Screenshot saved', '#fff');
}

document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && mode === 'playing' && !touchMode) pause(); });
canvas.addEventListener('click', () => { if (mode === 'playing' && !document.pointerLockElement && !touchMode) lockPointer(); });

/* ------------------------------------------------ input */
const SENS = 0.0022;
function look(dx, dy) { controls.yaw -= dx * SENS; controls.pitch = clamp(controls.pitch - dy * SENS, -1.0, 1.4); }
window.addEventListener('mousemove', (e) => { if (mode !== 'playing') return; if (document.pointerLockElement || e.buttons) look(e.movementX, e.movementY); });
let touchId = null, lx = 0, ly = 0;
canvas.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') { touchMode = true; touchId = e.pointerId; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(e.pointerId); } });
canvas.addEventListener('pointermove', (e) => { if (e.pointerId === touchId && mode === 'playing') { look((e.clientX - lx) * 1.4, (e.clientY - ly) * 1.4); lx = e.clientX; ly = e.clientY; } });
canvas.addEventListener('pointerup', (e) => { if (e.pointerId === touchId) touchId = null; });
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  keys.add(e.code);
  if (mode === 'playing') {
    if (e.code === 'KeyW' || e.code === 'Space' || e.code === 'ArrowUp') { controls.pull = true; e.preventDefault(); }
    if (e.code === 'KeyS' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowDown') { controls.dheel = true; e.preventDefault(); }
    if (e.code >= 'Digit1' && e.code <= 'Digit5') { const b = document.querySelectorAll('#chat button')[+e.code.slice(5) - 1]; b && game.chat(b.dataset.msg); }
    if (e.code === 'KeyP') photo();
    if (e.code === 'KeyM') document.getElementById('btnMute').click();
    if (e.code === 'KeyP' || e.code === 'Escape') { /* Esc handled by pointer lock exit */ }
    if (e.code === 'KeyG') pause();
  } else if (mode === 'paused' && (e.code === 'Escape' || e.code === 'Enter')) resume();
  else if (mode === 'menu' && e.code === 'Enter') startGame();
});
window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'KeyW' || e.code === 'Space' || e.code === 'ArrowUp') controls.pull = false;
  if (e.code === 'KeyS' || e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'ArrowDown') controls.dheel = false;
});
const hold = (id, key) => {
  const el = document.getElementById(id);
  const on = (e) => { e.preventDefault(); controls[key] = true; el.classList.add('active'); };
  const off = () => { controls[key] = false; el.classList.remove('active'); };
  el.addEventListener('pointerdown', on); el.addEventListener('pointerup', off); el.addEventListener('pointerleave', off); el.addEventListener('pointercancel', off);
};
hold('btnKhench', 'pullBtn'); hold('btnDheel', 'dheelBtn');
window.addEventListener('blur', () => { controls.pull = controls.dheel = controls.pullBtn = controls.dheelBtn = false; if (mode === 'playing') pause(); });

addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

/* ------------------------------------------------ loop */
let last = performance.now(); let t = 0, fpsAcc = 0, fpsN = 0, adaptT = 0;
const radar = document.getElementById('radar'), glare = document.getElementById('glare');
const sunV = new THREE.Vector3(), fwd = new THREE.Vector3();
function frame() {
  requestAnimationFrame(frame);
  const now = performance.now(); const dt = Math.min((now - last) / 1000, 0.05); last = now; t += dt;
  if (mode === 'menu') {
    // slow cinematic pan behind the menu
    const s = ui.selected; camera.position.set(s.x, s.roofH + 1.55, s.z);
    camera.rotation.set(0.28, -s.heading * Math.PI / 180 + Math.sin(t * 0.12) * 0.5, 0);
    world.update(t, camera);
  } else {
    if (mode === 'playing' || mode === 'ended') {
      const turn = (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0);
      controls.yaw += turn * 1.4 * dt;
      game.update(dt, t);
    }
    world.update(t, camera);
    if (mode === 'playing' || mode === 'ended') ui.drawRadar(radar, game.actors, camera.position, controls.yaw, game.windHeading);
  }
  // sun glare overlay
  sunV.copy(camera.position).addScaledVector(SUN_DIR, 1000).project(camera);
  camera.getWorldDirection(fwd);
  const facing = fwd.dot(SUN_DIR);
  if (sunV.z < 1 && facing > 0.35) {
    const x = (sunV.x * 0.5 + 0.5) * innerWidth, y = (-sunV.y * 0.5 + 0.5) * innerHeight, o = clamp((facing - 0.35) * 1.6, 0, 1);
    glare.style.opacity = o.toFixed(2);
    glare.style.background = `radial-gradient(circle at ${x}px ${y}px, rgba(255,236,190,0.55) 0, rgba(255,200,130,0.22) 14%, rgba(255,170,100,0.06) 34%, transparent 55%)`;
  } else glare.style.opacity = 0;

  renderer.render(scene, camera);

  // adaptive resolution
  fpsAcc += dt; fpsN++; adaptT += dt;
  if (adaptT > 2.5) {
    const fps = fpsN / fpsAcc; fpsAcc = 0; fpsN = 0; adaptT = 0;
    if (fps < 38 && pixelRatio > 0.75) { pixelRatio = Math.max(0.75, pixelRatio - 0.25); renderer.setPixelRatio(pixelRatio); renderer.setSize(innerWidth, innerHeight); }
    else if (fps > 58 && pixelRatio < Math.min(devicePixelRatio || 1, 1.75)) { pixelRatio = Math.min(Math.min(devicePixelRatio || 1, 1.75), pixelRatio + 0.25); renderer.setPixelRatio(pixelRatio); renderer.setSize(innerWidth, innerHeight); }
  }
}
frame();
document.getElementById('loading').classList.add('done');
window.__game = { game, controls, ui, get mode() { return mode; }, startGame, camera, world };
