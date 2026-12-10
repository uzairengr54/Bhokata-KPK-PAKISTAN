import { CONFIG } from './config.js';
import { SPOTS } from './spots.js';

const FLAGS = {
  PK: '<svg class="flagsvg" viewBox="0 0 24 16"><rect width="24" height="16" fill="#01411C"/><rect width="6" height="16" fill="#fff"/><circle cx="15" cy="8" r="4" fill="#fff"/><circle cx="16.3" cy="7.3" r="3.4" fill="#01411C"/><path d="M18.7 5l.5 1.4 1.5.1-1.2.9.4 1.4-1.2-.8-1.2.8.4-1.4-1.2-.9 1.5-.1z" fill="#fff"/></svg>',
  BD: '<svg class="flagsvg" viewBox="0 0 24 16"><rect width="24" height="16" fill="#006a4e"/><circle cx="10.5" cy="8" r="4.2" fill="#f42a41"/></svg>',
  AE: '<svg class="flagsvg" viewBox="0 0 24 16"><rect width="24" height="5.4" fill="#00732f"/><rect y="5.3" width="24" height="5.4" fill="#fff"/><rect y="10.6" width="24" height="5.4" fill="#000"/><rect width="6" height="16" fill="#ff0000"/></svg>',
};
export const flag = (c) => FLAGS[c] || FLAGS.PK;
const $ = (id) => document.getElementById(id);

export class UI {
  constructor() {
    this.el = { hud: $('hud'), menu: $('menu'), pause: $('pause'), end: $('end'), banner: $('banner'), tags: $('tags'), board: $('board'), feed: $('feed') };
    this._last = 0; this.tagEls = new Map();
    this.selected = SPOTS[0];
    const wrap = $('spots');
    SPOTS.forEach((s, i) => {
      const b = document.createElement('button'); b.className = 'spot' + (i === 0 ? ' sel' : '');
      b.innerHTML = `<b>${s.name}</b><small>${s.area}<br>${s.desc}</small>`;
      b.onclick = () => { this.selected = s; wrap.querySelectorAll('.spot').forEach((x) => x.classList.remove('sel')); b.classList.add('sel'); };
      wrap.appendChild(b);
    });
  }
  showMenu() { this.el.menu.classList.remove('hidden'); this.el.pause.classList.add('hidden'); this.el.end.classList.add('hidden'); this.el.hud.classList.add('hidden'); this.el.tags.style.display = 'none'; }
  showHUD(spot) {
    this.el.menu.classList.add('hidden'); this.el.pause.classList.add('hidden'); this.el.end.classList.add('hidden');
    this.el.hud.classList.remove('hidden'); this.el.tags.style.display = '';
    $('spotName').textContent = `${spot.name}, ${spot.area.split('·')[0].trim()}`;
    $('locCoords').textContent = `${spot.lat.toFixed(4)}° N, ${spot.lon.toFixed(4)}° E`;
    $('sbTarget').textContent = CONFIG.cutsToWin;
  }
  setPaused(p) { this.el.pause.classList.toggle('hidden', !p); }
  buildTags(actors) {
    this.el.tags.innerHTML = ''; this.tagEls.clear();
    actors.forEach((a) => {
      const d = document.createElement('div'); d.className = 'tag' + (a.isPlayer ? ' you' : '');
      d.innerHTML = `<span class="dot" style="background:${a.color}"></span>${a.isPlayer ? 'YOU' : a.name}${flag(a.flag)}<span class="bar"><i></i></span>`;
      this.el.tags.appendChild(d); this.tagEls.set(a, { d, bar: d.querySelector('.bar i') });
    });
  }
  updateTags(actors, camera, W, H, v) {
    for (const a of actors) {
      const t = this.tagEls.get(a); if (!t) continue;
      if (a.state !== 'flying') { t.d.style.display = 'none'; continue; }
      v.copy(a.pos); v.y += 6.5; v.project(camera);
      const dist = a.pos.distanceTo(camera.position);
      if (v.z > 1 || v.z < -1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1 || dist > 700) { t.d.style.display = 'none'; continue; }
      t.d.style.display = 'flex';
      t.d.style.left = ((v.x * 0.5 + 0.5) * W) + 'px'; t.d.style.top = ((-v.y * 0.5 + 0.5) * H) + 'px';
      t.d.style.opacity = dist > 450 ? 0.65 : 1;
      t.bar.style.width = Math.max(0, a.integrity * 100) + '%';
    }
  }
  updateBoard(actors) {
    const sorted = [...actors].sort((a, b) => b.points - a.points);
    this.el.board.innerHTML = sorted.map((a, i) => `<div class="row ${a.isPlayer ? 'me' : ''} ${a.state === 'flying' ? '' : 'out'}"><span>${i + 1}</span>${flag(a.flag)}<span><span class="dot" style="background:${a.color};display:inline-block;margin-right:5px"></span>${a.isPlayer ? 'You' : a.name}</span><span class="pts">${a.points}</span></div>`).join('');
    const alive = actors.filter((a) => a.state === 'flying').length;
    $('aliveCount').textContent = `👥 ${alive} / ${actors.length} kites flying`;
    $('sbYou').textContent = actors[0].points;
    $('sbRival').textContent = Math.max(...actors.slice(1).map((a) => a.points));
  }
  setTime(sec) { $('sbTime').textContent = `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`; }
  setStats(alt, wind, line) { $('stAlt').textContent = `${Math.round(alt)} m`; $('stWind').textContent = `${Math.round(wind)} km/h`; $('stLine').textContent = `${Math.round(line)} m`; }
  setStamina(f) { $('btnKhench').style.setProperty('--stam', `${Math.round(f * 100)}%`); }
  setCut(on, you = 1, rival = 1) { const c = $('cutbar'); c.classList.toggle('hidden', !on); if (on) { $('cbYou').style.setProperty('--v', Math.max(0, you)); $('cbRival').style.setProperty('--v', Math.max(0, rival)); } }
  banner(big, small, lose = false) {
    const b = this.el.banner; b.classList.remove('show', 'lose'); void b.offsetWidth;
    b.querySelector('.b-big').textContent = big; b.querySelector('.b-small').textContent = small || '';
    if (lose) b.classList.add('lose'); b.classList.add('show');
  }
  feed(name, msg, color = '#f5c04a') {
    const d = document.createElement('div'); d.innerHTML = `<b style="color:${color}">${name}</b> ${msg}`; this.el.feed.appendChild(d);
    setTimeout(() => d.remove(), 6000); while (this.el.feed.children.length > 5) this.el.feed.firstChild.remove();
  }
  tip(text) { $('tip').textContent = text; }
  showEnd(actors, winner) {
    this.el.end.classList.remove('hidden');
    $('endTitle').textContent = winner.isPlayer ? '🏆 You win — Bo Kata!' : `${winner.name} wins`;
    const sorted = [...actors].sort((a, b) => b.points - a.points);
    $('endList').innerHTML = sorted.map((a) => `<div class="row"><span>${a.isPlayer ? 'You' : a.name}</span><span>${a.cuts} cuts · ${a.points} pts</span></div>`).join('');
  }
  drawRadar(canvas, actors, camPos, yaw, windHeading) {
    const ctx = canvas.getContext('2d'), S = canvas.width, c = S / 2, Rr = c - 8, range = 320;
    ctx.clearRect(0, 0, S, S);
    ctx.fillStyle = 'rgba(20,30,70,0.85)'; ctx.beginPath(); ctx.arc(c, c, c - 3, 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
    for (const f of [0.33, 0.66, 1]) { ctx.beginPath(); ctx.arc(c, c, Rr * f, 0, 7); ctx.stroke(); }
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const proj = (dx, dz, r = 1) => [c + (dx * rx + dz * rz) * r, c - (dx * fx + dz * fz) * r];
    // view cone
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.moveTo(c, c); ctx.arc(c, c, Rr, -Math.PI / 2 - 0.9, -Math.PI / 2 + 0.9); ctx.closePath(); ctx.fill();
    // north + wind
    const [nx, ny] = proj(0, -1, Rr - 12); ctx.fillStyle = '#ffd25e'; ctx.font = 'bold 22px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', nx, ny);
    const wd = [Math.sin(windHeading), -Math.cos(windHeading)]; const [wx, wy] = proj(wd[0], wd[1], Rr * 0.6);
    ctx.strokeStyle = 'rgba(160,220,255,0.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(c, c); ctx.lineTo(wx, wy); ctx.stroke();
    for (const a of actors) {
      if (a.state !== 'flying') continue;
      const dx = a.pos.x - camPos.x, dz = a.pos.z - camPos.z; const d = Math.hypot(dx, dz); const k = Math.min(1, range / Math.max(d, 1)) * Rr / range;
      const [px, py] = proj(dx, dz, k > Rr / range ? Rr / range : k * (d > range ? 1 : 1));
      const f = d > range ? Rr / d : Rr / range;
      const [qx, qy] = proj(dx, dz, f);
      ctx.fillStyle = a.color; ctx.beginPath(); ctx.arc(qx, qy, a.isPlayer ? 7 : 5.5, 0, 7); ctx.fill();
      if (a.isPlayer) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.stroke(); }
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(c, c - 9); ctx.lineTo(c + 7, c + 7); ctx.lineTo(c - 7, c + 7); ctx.closePath(); ctx.fill();
  }
}
