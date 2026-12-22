// Board renderer (Canvas 2D, logical 540x960 board)
import { img, meta, ready } from '../assets.js';
import { fillet, rng } from '../engine/geom.js';
import { W, BT, MOUTH_X, START_X, R1, R2, LL, LC, GAP, LEN, COLOR_HEX } from '../engine/net.js';
import { WORLDS, COLOR_INDEX } from '../worlds.js';
import { placeName } from '../i18n.js';

export const H = 960;
const TAN30 = Math.tan(Math.PI / 6);

// Sprites are pre-scaled (and pre-shadowed) once into small bitmaps; drawing them is then cheap on phones.
const cache = new Map(); let cacheScale = 1, direct = false;
export function setSpriteScale(k) { if (k !== cacheScale) { cacheScale = k; cache.clear(); } if (cache.size > 260) cache.clear(); }
export function sprite(key, w, h, shadow, offset) {
  const id = key + '|' + w.toFixed(1) + '|' + h.toFixed(1) + '|' + (shadow || 0) + (offset ? 'o' : ''); let s = cache.get(id); if (s) return s;
  const pad = shadow ? shadow + 6 : 1, cv = document.createElement('canvas'), k = cacheScale;
  cv.width = Math.max(1, Math.ceil((w + pad * 2) * k)); cv.height = Math.max(1, Math.ceil((h + pad * 2) * k));
  const x = cv.getContext('2d'); x.imageSmoothingQuality = 'high'; x.scale(k, k);
  if (shadow) { x.shadowColor = 'rgba(20,30,15,.38)'; x.shadowBlur = shadow; if (offset) { x.shadowOffsetX = 2; x.shadowOffsetY = 4; } }
  x.drawImage(img(key), pad, pad, w, h); s = { cv, pad }; cache.set(id, s); return s;
}
export function drawImg(c, key, x, y, w, opt = {}) {
  const im = img(key); if (!im.complete || !im.naturalWidth) return;
  const m = meta(key); const h = opt.h || w * m.h / m.w;
  c.save(); c.translate(x, y); if (opt.rot) c.rotate(opt.rot); if (opt.flip) c.scale(-1, 1); if (opt.zoom) c.scale(opt.zoom, opt.zoom);
  if (opt.alpha !== undefined) c.globalAlpha *= opt.alpha;
  const ax = opt.ax ?? 0.5, ay = opt.ay ?? 0.5;
  if (direct) {
    if (opt.shadow) { c.shadowColor = 'rgba(20,30,15,.38)'; c.shadowBlur = opt.shadow; c.shadowOffsetX = 2; c.shadowOffsetY = 4; }
    c.drawImage(im, -w * ax, -h * ay, w, h);
  } else { const s = sprite(key, w, h, opt.shadow, !opt.rot && !opt.flip); c.drawImage(s.cv, -w * ax - s.pad, -h * ay - s.pad, s.cv.width / cacheScale, s.cv.height / cacheScale); }
  c.restore();
}
// soft round glow, drawn once per colour
const glows = new Map();
export function glow(c, x, y, rad, col, alpha = 1) {
  let g = glows.get(col);
  if (!g) { g = document.createElement('canvas'); g.width = g.height = 64; const q = g.getContext('2d'), r = q.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, col); r.addColorStop(.45, col + '99'); r.addColorStop(1, col + '00'); q.fillStyle = r; q.fillRect(0, 0, 64, 64); glows.set(col, g); }
  const a = c.globalAlpha; c.globalAlpha = a * Math.max(0, Math.min(1, alpha)); c.drawImage(g, x - rad, y - rad, rad * 2, rad * 2); c.globalAlpha = a;
}
export function staticPass(fn) { direct = true; try { fn(); } finally { direct = false; } }

export class Board {
  constructor(lv, sim, skin, gold) {
    this.lv = lv; this.sim = sim; this.net = sim.net; this.world = WORLDS[lv.world];
    this.skin = skin; this.gold = gold;
    this.static = null; this.fx = []; this.shake = 0;
    this.r = rng(lv.n * 131 + 7);
    this.fade = new Map(); // train id -> alpha for delivered
    this.drops = Array.from({ length: 170 }, () => [this.r() * 600 - 40, this.r() * 1100, 12 + this.r() * 12, .18 + this.r() * .25]);
    this.flakes = Array.from({ length: 90 }, () => [this.r() * 560, this.r() * 1100, 1.2 + this.r() * 2.2, this.r() * 6]);
    this.fogs = Array.from({ length: 6 }, (_, i) => [this.r() * 200 - 60, BT + 40 + i * 110 + this.r() * 40, 160 + this.r() * 80, this.r()]);
    this.tunnelKey = 'tun_' + this.world.tunnel;
    this.decor = this.placeDecor();
  }
  stationKey(color) { return `st_${this.world.st}_${color}`; }
  trainKeys(color) {
    // every train is painted in the color of the station it is heading to
    const s = this.skin;
    if (s === 'classic') return [`t_${color}_l`, `t_${color}_c`];
    const map = { service: 't_service', freight: 't_freight', steam: 't_steam', bullet: 't_bullet', redexp: 't_tr', nightexp: 't_night', goldexp: 't_gold' };
    const b = (map[s] || this.world.train) + '_' + color;
    return [b + '_l', b + '_c'];
  }
  allKeys() {
    const ks = [this.world.ground, this.tunnelKey, this.world.lm, 'lever', 'lever_off', 'sig_red', 'sig_green', 'w_frozen', 'boom', 'coin', 'sparkle', 'smoke0', 'smoke1', 'check', 'warn',
      'ust', 'alt', 'star', 'star_off', 'heart', 'heart_off', 'pause', 'ticket', 'ticket_gold', 'bub_tip', 'bub_hurry', 'face0', 'face5', 'fx_fog0', 'fx_fog1', 'fx_splash0', 'fx_splash1',
      'cow0', 'cow1', 'cross_open', 'cross_closed', 'car_red', 'car_blue', 'car_green', 'taxi', 'w_rain', 'w_fog', 'w_snow', 'stamp5', 'mascot1'];
    for (const s of this.lv.stations) ks.push(this.stationKey(s.color));
    for (const s of this.lv.stations) ks.push(...this.trainKeys(s.color));
    if (this.lv.weather === 'fog') ks.push(...this.trainKeys('grey'));
    for (const d of this.decor) ks.push(d.key);
    return [...new Set(ks)];
  }
  // ---------- static layer ----------
  trackSegments() {
    const segs = [], L = this.net.L, ys = this.net.ys;
    const incoming = {}; for (const s of this.net.sw) { incoming[s.to] = Math.min(incoming[s.to] ?? 1e9, s.x0 + s.dx - 18); }
    for (let r = 0; r < this.lv.R; r++) {
      const isEntry = this.lv.entries.includes(r);
      const x0 = isEntry ? START_X : Math.min(incoming[r] ?? L.SX0 - 60, ...this.net.byRow[r].map(s => s.xd - 30));
      segs.push({ pts: [[x0, ys[r]], [L.endX + 4, ys[r]]], bumper: !isEntry ? [x0, ys[r]] : null });
    }
    for (const s of this.net.sw) {
      const pts = fillet([[s.x0 - 120, s.y0], [s.x0, s.y0], [s.x0 + s.dx, s.y1], [s.x0 + s.dx + 120, s.y1]], [R1, R2], 1.5)
        .filter(p => p[0] >= s.xd - 1 && p[0] <= s.xm + 2);
      segs.push({ pts, link: s.id });
    }
    return segs;
  }
  placeDecor() {
    const r = this.r, L = this.net.L, ys = this.net.ys, dec = this.world.decor, wid = this.world.id;
    const segs = this.trackSegments();
    const samples = [];
    for (const s of segs) for (let i = 1; i < s.pts.length; i++) { // points every ~10px along every track piece
      const [ax, ay] = s.pts[i - 1], [bx, by] = s.pts[i], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) / 10));
      for (let k = 0; k <= n; k++) samples.push([ax + (bx - ax) * k / n, ay + (by - ay) * k / n]);
    }
    const placed = [];
    // keep out: tunnels, levers, signals, stations, crossing, cows
    for (const e of this.lv.entries) { placed.push([MOUTH_X - 30, ys[e], 110]); placed.push([MOUTH_X + 30, ys[e] - 26, 40]); }
    for (const s of this.net.sw) placed.push([s.lx, s.ly, 48]);
    for (const st of this.lv.stations) placed.push([L.SX0 - 22, ys[st.row] - 46, 46]); // hurry bubble
    if (this.lv.crossing) placed.push([this.lv.crossing.x, ys[this.lv.crossing.row], 80]);
    const free = (x, y, rad) => {
      if (x + rad * .45 > L.SX0 - 4 || x < -40 || y < -70 || y > 1040) return false;
      for (const [px, py] of samples) { const dx = px - x, dy = py - y; if (dx * dx + dy * dy < (rad * .5 + 16) ** 2) return false; }
      for (const [qx, qy, qr] of placed) { const dx = qx - x, dy = qy - y; if (dx * dx + dy * dy < ((rad + qr) * .5) ** 2) return false; }
      return true;
    };
    const items = [];
    // landmark: try a few spots
    let best = null;
    for (let k = 0; k < 600; k++) {
      const x = 70 + r() * (L.SX0 - 140), y = 70 + r() * 780;
      if (!free(x, y, 126)) continue;
      let d = 1e9; for (const [px, py] of samples) d = Math.min(d, Math.hypot(px - x, py - y));
      const sc = d - Math.abs(y - 463) * 0.15; // open space, not too far from the middle
      if (!best || sc > best.sc) best = { x, y, sc };
    }
    if (best) { placed.push([best.x, best.y, 126]); items.push({ key: this.world.lm, x: best.x, y: best.y, w: 112, lm: true }); }
    const pick = arr => arr[Math.floor(r() * arr.length)];
    const plan = [['houses', 11, 50, 62], ['trees', 60, 30, 46], ['misc', 7, 34, 46]];
    for (const [kind, n, lo, hi] of plan) {
      const list = dec[kind]; if (!list || !list.length) continue;
      let cnt = 0;
      for (let k = 0; k < 4000 && cnt < n; k++) {
        const w = lo + r() * (hi - lo), x = -30 + r() * (L.SX0 + 30), y = -60 + r() * 1090;
        if (free(x, y, w)) { placed.push([x, y, w]); items.push({ key: `d_${wid}_${pick(list)}`, x, y, w }); cnt++; }
      }
    }
    items.sort((a, b) => a.y - b.y);
    return items;
  }
  buildStatic(view) { setSpriteScale(view.scale); staticPass(() => this._buildStatic(view)); }
  _buildStatic(view) {
    const { pw, ph, scale, ox, oy } = view;
    const cv = document.createElement('canvas'); cv.width = pw; cv.height = ph;
    const c = cv.getContext('2d');
    // ground pattern across the whole screen
    const g = img(this.world.ground);
    if (g.complete && g.naturalWidth) {
      const tile = 270 * scale; const tc = document.createElement('canvas'); tc.width = tc.height = Math.round(tile);
      tc.getContext('2d').drawImage(g, 0, 0, tc.width, tc.height);
      c.fillStyle = c.createPattern(tc, 'repeat'); c.fillRect(0, 0, pw, ph);
    } else { c.fillStyle = '#6f9e4e'; c.fillRect(0, 0, pw, ph); }
    c.setTransform(scale, 0, 0, scale, ox, oy);
    // tracks
    const segs = this.trackSegments();
    const snow = this.world.id === 'ch';
    const layers = [[21, '#5c4c3c'], [19, snow ? '#9aa3ab' : '#7d6b57'], [16, snow ? '#e8edf1' : '#b3ada2', [2.4, 3.6]], [10.5, '#8e949c'], [8.2, '#c9ced5'], [6.8, snow ? '#9aa3ab' : '#7d6b57'], [6.8, snow ? '#e8edf1' : '#b3ada2', [2.4, 3.6]]];
    c.lineJoin = 'round'; c.lineCap = 'butt';
    for (const [w, col, dash] of layers) {
      for (const s of segs) {
        c.beginPath(); s.pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
        c.lineWidth = w; c.strokeStyle = col; c.setLineDash(dash || []); c.stroke();
      }
    }
    c.setLineDash([]);
    for (const s of segs) if (s.bumper) { // buffer stop
      const [x, y] = s.bumper; c.fillStyle = '#7a1f14'; c.fillRect(x - 5, y - 12, 7, 24); c.fillStyle = '#fff'; c.fillRect(x - 5, y - 4, 7, 4); c.fillRect(x - 5, y + 4, 7, 4);
    }
    // crossing base drawn dynamically. decor
    for (const d of this.decor) drawImg(c, d.key, d.x, d.y, d.w, { shadow: 6 });
    // tunnels
    const tm = meta(this.tunnelKey), TW = Math.min(104, this.net.L.rowH * 0.92 * tm.w / tm.h), TH = TW * tm.h / tm.w;
    for (const e of this.lv.entries) {
      const y = this.net.ys[e];
      drawImg(c, this.tunnelKey, MOUTH_X - (tm.mx - 0.5) * TW, y - (tm.my - 0.5) * TH, TW, { shadow: 8 });
    }
    // stations
    const L = this.net.L;
    for (const s of this.lv.stations) {
      const key = this.stationKey(s.color), m = meta(key), SH = L.SW * m.h / m.w, y = this.net.ys[s.row];
      drawImg(c, key, L.SX0 + L.SW / 2, y - (m.trk || .92) * SH + SH / 2, L.SW, { shadow: 8 });
    }
    // station name plaques
    const names = this.world.names;
    c.font = '800 11.5px "Fira Sans", system-ui, sans-serif'; c.textBaseline = 'middle';
    for (const s of this.lv.stations) {
      const y = this.net.ys[s.row], key = this.stationKey(s.color), m = meta(key), SH = L.SW * m.h / m.w;
      const top = y - (m.trk || .92) * SH;
      const nm = placeName(names[COLOR_INDEX[s.color]]);
      const tw = c.measureText(nm).width, w = tw + 30, x0 = L.SX0 + 4, yy = Math.max(top + 4, BT - 6);
      rr(c, x0, yy, w, 22, 8); c.fillStyle = 'rgba(74,42,20,.93)'; c.fill(); c.lineWidth = 1.6; c.strokeStyle = '#d9a75a'; c.stroke();
      c.beginPath(); c.arc(x0 + 11, yy + 11, 5, 0, 7); c.fillStyle = COLOR_HEX[s.color]; c.fill();
      c.fillStyle = '#ffe9a8'; c.fillText(nm, x0 + 20, yy + 11.5);
      s._plaque = [x0, yy, w];
    }
    this.static = cv; this.view = view;
  }

  // ---------- dynamic ----------
  draw(c, now, dt) {
    const v = this.view, sim = this.sim;
    let sx = 0, sy = 0;
    if (this.shake > 0) { this.shake -= dt; const a = this.shake * 14; sx = (Math.random() - .5) * a; sy = (Math.random() - .5) * a; }
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.drawImage(this.static, sx * v.scale, sy * v.scale);
    c.setTransform(v.scale, 0, 0, v.scale, v.ox + sx * v.scale, v.oy + sy * v.scale);
    this.drawSwitchMarks(c, now);
    if (sim.cross) this.drawCrossing(c, now);
    this.drawTrains(c, now);
    this.drawCows(c, now);
    this.drawStationHints(c, now);
    this.drawFx(c, dt);
    this.drawWeather(c, now, dt);
    this.drawLevers(c, now);   // controls stay visible above fog / night
    this.drawSignals(c, now);
  }
  drawSwitchMarks(c, now) {
    const sim = this.sim;
    for (const s of this.net.sw) {
      const st = sim.swState[s.id];
      // gap on inactive branch + glow on active
      const dirY = s.y1 > s.y0 ? 1 : -1;
      const ang = st ? dirY * Math.PI / 3 * 0.55 : 0;
      const bx = s.xd + 6, by = s.y0 + (st ? dirY * 2 : 0);
      // inactive branch cut
      c.save(); c.translate(s.xd + 14, s.y0 + (st ? 0 : dirY * 5)); c.rotate(st ? 0 : dirY * 0.42);
      c.fillStyle = this.world.id === 'ch' ? '#9aa3ab' : '#6d5c4a'; c.fillRect(-4, -6, 8, 12); c.restore();
      // arrow along active branch
      c.save(); c.translate(bx, by); c.rotate(ang);
      c.globalAlpha = 0.85 + 0.15 * Math.sin(now * 5);
      c.beginPath(); c.moveTo(6, -6); c.lineTo(20, 0); c.lineTo(6, 6); c.lineWidth = 4.5; c.lineCap = 'round'; c.lineJoin = 'round';
      c.strokeStyle = 'rgba(40,25,10,.6)'; c.stroke(); c.lineWidth = 3; c.strokeStyle = '#ffe14a'; c.stroke();
      c.restore();
    }
  }
  drawLevers(c, now) {
    const sim = this.sim;
    for (const s of this.net.sw) {
      const st = sim.swState[s.id], ice = sim.ice[s.id];
      c.save(); c.translate(s.lx, s.ly);
      c.beginPath(); c.arc(1.5, 3, 17, 0, 7); c.fillStyle = 'rgba(0,0,0,.28)'; c.fill();
      const pulse = this.hint === s.id ? 1 + 0.12 * Math.sin(now * 8) : 1;
      c.scale(pulse, pulse);
      drawImg(c, sim.tapsLeft > 0 ? 'lever' : 'lever_off', 0, 0, 36, { flip: !!st });
      if (ice) drawImg(c, 'w_frozen', 0, 0, 38, { alpha: 0.92 });
      c.restore();
      const ry = this.ripples && this.ripples[s.id];
      if (ry && now - ry < 0.35) { const k = (now - ry) / 0.35; c.beginPath(); c.arc(s.lx, s.ly, 18 + k * 18, 0, 7); c.strokeStyle = `rgba(255,233,120,${1 - k})`; c.lineWidth = 3; c.stroke(); }
    }
  }
  drawSignals(c, now) {
    const sim = this.sim;
    this.lv.entries.forEach((e, i) => {
      const y = this.net.ys[e];
      drawImg(c, sim.signals[i] ? 'sig_green' : 'sig_red', MOUTH_X + 30, y - 24, 15, { shadow: 3 });
      // tunnel mouth glows in the colour of the train coming through it (grey in fog)
      const tr = sim.trains.find(t => t.entry === e && !t.arrived && t.path.at(t.s)[0] < MOUTH_X + 6);
      if (tr) {
        const hx = tr.path.at(tr.s)[0], k = Math.max(0, Math.min(1, (hx - START_X) / (MOUTH_X - START_X)));
        const col = this.lv.weather === 'fog' ? '#c9ccd1' : COLOR_HEX[tr.color];
        const fl = 0.85 + 0.15 * Math.sin(now * 12), gx = MOUTH_X - 4;
        glow(c, gx, y, 34 + 18 * k, col, (0.45 + 0.55 * k) * fl);
      }
    });
  }
  sigPos(i) { const y = this.net.ys[this.lv.entries[i]]; return [MOUTH_X + 30, y - 24]; }
  drawTrains(c, now) {
    const sim = this.sim;
    c.save(); c.beginPath(); c.rect(MOUTH_X - 1, -200, 900, 1400); c.clip();
    const fogX = this.lv.weather === 'fog' ? MOUTH_X + 150 : -999;
    for (const tr of sim.trains) {
      let alpha = 1;
      if (tr.arrived) alpha = Math.max(0, 1 - (sim.t - tr.arrivedAt) / 0.5);
      const p = tr.path, s = tr.s;
      const [kl, kc] = this.trainKeys(p.at(s)[0] < fogX ? 'grey' : tr.color); // inside the fog: grey until it comes out
      // headlight glow
      const hp = p.at(s), hb = p.at(s - 4);
      const dx = hp[0] - hb[0], dy = hp[1] - hb[1], dl = Math.hypot(dx, dy) || 1;
      const hx = hp[0] + dx / dl * 9, hy = hp[1] + dy / dl * 9;
      const night = this.world.tint === 'night';
      glow(c, hx, hy, night ? 46 : 22, '#fff0b4', (night ? .6 : .4) * alpha);
      if (this.gold) { const g = p.at(s - LEN / 2); glow(c, g[0], g[1], 70, '#ffd64a', .55 * alpha); } // Altın Tren
      const cars = [[kc, s - LL - GAP - LC / 2, LC, LC + 3], [kl, s - LL / 2, LL, LL + 4]];
      for (const [k, sc, L, wdraw] of cars) {
        const fa = p.at(sc + L * .34), ba = p.at(sc - L * .34);
        const cx = (fa[0] + ba[0]) / 2, cy = (fa[1] + ba[1]) / 2, ang = Math.atan2(fa[1] - ba[1], fa[0] - ba[0]) + Math.PI;
        const m = meta(k), hh = 17;
        drawImg(c, k, cx, cy, wdraw, { h: hh, rot: ang, alpha, shadow: 4 });
      }
    }
    c.restore();
  }
  drawCows(c, now) {
    for (const cw of this.sim.cows) {
      if (cw.state === 'wait' || cw.state === 'gone') continue;
      const y = this.net.ys[cw.row];
      let off = 0, a = 1;
      if (cw.state === 'in') off = -46 * (1 - Math.min(1, cw.tt / 0.9));
      if (cw.state === 'out') { off = 46 * Math.min(1, cw.tt / 0.9); a = 1 - Math.min(1, cw.tt / 0.9); }
      drawImg(c, cw.id % 2 ? 'cow1' : 'cow0', cw.x, y + off, 30, { rot: Math.PI / 2 + Math.sin(now * 3 + cw.id) * 0.08, alpha: a, shadow: 4 });
      if (cw.state === 'on' || cw.state === 'in') {
        const k = 0.5 + 0.5 * Math.sin(now * 6);
        c.beginPath(); c.arc(cw.x, y + off, 22 + k * 4, 0, 7); c.strokeStyle = `rgba(255,80,60,${0.5 + 0.4 * k})`; c.lineWidth = 2.5; c.stroke();
      }
    }
  }
  drawCrossing(c, now) {
    const x = this.sim.cross, y = this.net.ys[x.row];
    drawImg(c, x.closed ? 'cross_closed' : 'cross_open', x.x, y, 96, { shadow: 5 });
    const keys = ['car_red', 'car_blue', 'car_green', 'taxi'];
    for (const k of x.cars) if (k.y !== null && !k.done) {
      const a = Math.min(1, (k.y - (y - 78)) / 14, (y + 78 - k.y) / 14);
      drawImg(c, keys[k.i % 4], x.x - 8, k.y, 17, { rot: Math.PI, alpha: Math.max(0, a), shadow: 3 });
    }
  }
  drawStationHints(c, now) {
    const sim = this.sim, L = this.net.L;
    for (const tp of sim.tips) {
      if (tp.used || sim.t < tp.t || sim.t > tp.t + tp.dur) continue;
      const row = this.net.stationRow[tp.color], y = this.net.ys[row];
      const bob = Math.sin(now * 4) * 2;
      drawImg(c, 'bub_hurry', L.SX0 - 22, y - 46 + bob, 34, { shadow: 3 });
      const left = tp.t + tp.dur - sim.t;
      c.fillStyle = '#fff'; c.strokeStyle = '#7a1208'; c.lineWidth = 3; c.font = '900 11px "Fira Sans"'; c.textAlign = 'center';
      c.strokeText(Math.ceil(left) + 's', L.SX0 - 22, y - 20 + bob); c.fillText(Math.ceil(left) + 's', L.SX0 - 22, y - 20 + bob); c.textAlign = 'left';
    }
  }
  addFx(kind, x, y, data = {}) { this.fx.push({ kind, x, y, t: 0, ...data }); }
  drawFx(c, dt) {
    const keep = [];
    for (const f of this.fx) {
      f.t += dt; const k = f.t;
      if (f.kind === 'coin') {
        if (k > 1.1) continue; const a = Math.min(1, (1.1 - k) * 3);
        drawImg(c, 'coin', f.x, f.y - k * 40, 24, { alpha: a });
        if (f.text) { txt(c, f.text, f.x + 18, f.y - k * 40 + 5, 15, '#ffd84a', '#4a2a14', 4, a, 'left'); }
      } else if (f.kind === 'spark') {
        if (k > .7) continue; drawImg(c, 'sparkle', f.x, f.y, 80, { zoom: (40 + k * 60) / 80, alpha: 1 - k / .7 });
      } else if (f.kind === 'wrong') {
        if (k > 1.2) continue; drawImg(c, 'warn', f.x, f.y - k * 16, 30, { alpha: Math.min(1, (1.2 - k) * 3) });
      } else if (f.kind === 'boom') {
        if (k > 2.5) continue; const s = Math.min(1, k * 4);
        drawImg(c, 'boom', f.x, f.y, 140, { zoom: (1 + s) / 2, alpha: k < 1.6 ? 1 : 1 - (k - 1.6) / .9 });
      } else if (f.kind === 'smoke') {
        if (k > 1.4) continue; drawImg(c, f.k || 'smoke0', f.x + k * 10, f.y - k * 30, 60, { zoom: (24 + k * 30) / 60, alpha: 0.7 * (1 - k / 1.4) });
      } else if (f.kind === 'splash') {
        if (k > .5) continue; drawImg(c, k < .25 ? 'fx_splash0' : 'fx_splash1', f.x, f.y, 20, { zoom: (16 + k * 10) / 20, alpha: .8 * (1 - k / .5) });
      } else if (f.kind === 'ring') {
        if (k > .4) continue; c.beginPath(); c.arc(f.x, f.y, 14 + k * 50, 0, 7); c.strokeStyle = `rgba(255,255,255,${1 - k / .4})`; c.lineWidth = 3; c.stroke();
      }
      keep.push(f);
    }
    this.fx = keep;
  }
  drawWeather(c, now, dt) {
    const w = this.lv.weather, view = this.view;
    const X0 = -view.ox / view.scale, Y0 = -view.oy / view.scale, X1 = X0 + view.pw / view.scale, Y1 = Y0 + view.ph / view.scale;
    if (w === 'rain') {
      c.fillStyle = 'rgba(30,45,75,.16)'; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      c.lineWidth = 1.1; c.strokeStyle = 'rgba(215,228,255,.32)'; c.beginPath();
      for (const d of this.drops) {
        d[1] += 620 * dt; d[0] += 170 * dt; if (d[1] > Y1) { d[1] = Y0 - 20; d[0] = X0 + Math.random() * (X1 - X0 + 60) - 60; }
        c.moveTo(d[0], d[1]); c.lineTo(d[0] + d[2] * .28, d[1] + d[2]);
      }
      c.stroke();
      if (Math.random() < dt * 7) this.addFx('splash', 20 + Math.random() * (this.net.L.SX0 - 20), BT + Math.random() * 640);
    } else if (w === 'snow' || this.world.id === 'ch') {
      c.fillStyle = 'rgba(255,255,255,.85)';
      for (const f of this.flakes) {
        f[1] += (26 + f[2] * 10) * dt; f[0] += Math.sin(now + f[3]) * 12 * dt;
        if (f[1] > Y1) { f[1] = Y0 - 5; f[0] = X0 + Math.random() * (X1 - X0); }
        c.beginPath(); c.arc(f[0], f[1], f[2], 0, 7); c.fill();
      }
    } else if (w === 'fog') {
      // soft drifting mist over the tunnel side of the board
      const FX = MOUTH_X + 190;
      const g = c.createLinearGradient(X0, 0, FX, 0); g.addColorStop(0, 'rgba(236,240,244,.82)'); g.addColorStop(.62, 'rgba(236,240,244,.45)'); g.addColorStop(1, 'rgba(236,240,244,0)');
      c.fillStyle = g; c.fillRect(X0, Y0, FX - X0, Y1 - Y0);
      for (const f of this.fogs) {
        const x = MOUTH_X + 40 + f[0] * .5 + Math.sin(now * .22 + f[3] * 6) * 26, y = f[1] + Math.cos(now * .17 + f[3] * 4) * 10, rad = f[2] * .8;
        glow(c, x, y, rad, '#f4f6f9', .45);
      }
    }
    if (this.world.tint === 'night' || w === 'night') {
      c.fillStyle = 'rgba(10,16,48,.38)'; c.fillRect(X0, Y0, X1 - X0, Y1 - Y0);
      c.globalCompositeOperation = 'lighter';
      for (const tr of this.sim.trains) {
        const p = tr.path.at(tr.s), q = tr.path.at(tr.s - 4); const dx = p[0] - q[0], dy = p[1] - q[1], l = Math.hypot(dx, dy) || 1;
        glow(c, p[0] + dx / l * 30, p[1] + dy / l * 30, 44, '#ffdc8c', .3);
      }
      c.globalCompositeOperation = 'source-over';
    }
  }
}

export function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
export function txt(c, s, x, y, size, col = '#fff', stroke = '#3b2210', sw = 5, alpha = 1, align = 'center', weight = 900) {
  c.save(); c.globalAlpha *= alpha; c.font = `${weight} ${size}px "Fira Sans", system-ui, sans-serif`; c.textAlign = align; c.textBaseline = 'alphabetic';
  if (stroke) { c.lineJoin = 'round'; c.lineWidth = sw; c.strokeStyle = stroke; c.strokeText(s, x, y); }
  c.fillStyle = col; c.fillText(s, x, y); c.restore();
}
