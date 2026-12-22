// Match-3 stage screen: drawing, animation and input. Rules live in board.js.
import { Match, stars, ROW, COL, BOMB, GOLD } from './board.js';
import { drawImg, txt, rr, glow, setSpriteScale, staticPass } from '../game/render.js';
import { preload, sfx, img } from '../assets.js';
import { WORLDS } from '../worlds.js';
import { rng } from '../engine/geom.js';
import { t } from '../i18n.js';
import { haptic } from '../native.js';

export const PIECES = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];
const HEX = ['#ff6a55', '#5fa4ff', '#5fd873', '#ffd84a', '#c67be6', '#ffa14a'];
const CELL = 62, TICK = 0.05; // seconds per cell while falling
const ease = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k);

export class MatchGame {
  constructor(root, lv, world, opts) {
    this.root = root; this.lv = lv; this.world = WORLDS[world]; this.opts = opts;
    this.m = new Match(lv);
    this.canvas = document.createElement('canvas'); this.canvas.className = 'gamecv'; root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.paused = true; this.now = 0; this.idle = 0; this.fx = []; this.busy = false; this.endSent = false; this.sel = -1; this.hint = null;
    this.shown = new Map(); // piece id -> {p, x, y, a, z}
    this.goalsShown = this.m.goals.map(g => g.left); this.crateShown = this.m.crate.slice(); this.iceShown = this.m.ice.slice(); this.movesShown = this.m.moves;
    this.resize = this.resize.bind(this); this.frame = this.frame.bind(this);
    window.addEventListener('resize', this.resize);
    const on = (e, f) => this.canvas.addEventListener(e, f);
    on('pointerdown', e => this.down(e)); on('pointermove', e => this.drag(e)); on('pointerup', () => { this.press = null; }); on('pointercancel', () => { this.press = null; });
    this.sync();
  }
  keys() {
    const d = this.world.decor, w = this.world;
    return [...PIECES.map(c => 'm_' + c), 'm_gold', 'm_crate', 'm_crate1', 'm_ring', 'm_arrows', w.ground, 'ust', 'alt', 'pause', 'star', 'star_off', 'check', 'boom', 'face0', 'coin',
      ...PIECES.flatMap(c => [`${w.train}_${c}_l`, `${w.train}_${c}_c`]), ...d.trees.concat(d.houses).map(i => `d_${w.id}_${i}`)];
  }
  async start() { await preload(this.keys()); this.resize(); this.running = true; this.last = performance.now(); requestAnimationFrame(this.frame); }
  destroy() { this.running = false; window.removeEventListener('resize', this.resize); this.canvas.remove(); }
  setPaused(p) { this.paused = p; this.last = performance.now(); }
  sync() { this.shown.clear(); this.m.cells.forEach((p, i) => { if (p) this.shown.set(p.id, { p, x: i % this.m.W, y: Math.floor(i / this.m.W), a: 1, z: 1 }); }); }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2), vw = this.root.clientWidth || innerWidth, vh = this.root.clientHeight || innerHeight;
    const pw = Math.round(vw * dpr), ph = Math.round(vh * dpr), scale = Math.min(pw / 540, ph / 960);
    this.canvas.width = pw; this.canvas.height = ph; this.canvas.style.width = vw + 'px'; this.canvas.style.height = vh + 'px';
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;visibility:hidden;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)';
    document.body.appendChild(d); const cs = getComputedStyle(d), k = dpr / scale; const top = (parseFloat(cs.paddingTop) || 0) * k, bot = (parseFloat(cs.paddingBottom) || 0) * k; d.remove();
    const Hs = ph / scale, y0 = top + 136, y1 = Hs - bot - 190;
    this.v = { pw, ph, scale, dpr, Hs, top, bot, hx: (pw / scale - 540) / 2 };
    this.bx = 270 - this.m.W * CELL / 2; this.by = y0 + Math.max(4, (y1 - y0 - this.m.H * CELL) / 2);
    setSpriteScale(scale); this.buildStatic(); this.drawn = false;
  }
  buildStatic() {
    const v = this.v, m = this.m, cv = document.createElement('canvas'); cv.width = v.pw; cv.height = v.ph; const c = cv.getContext('2d');
    staticPass(() => {
      const g = img(this.world.ground), T = Math.round(270 * v.scale), tc = document.createElement('canvas'); tc.width = tc.height = T;
      if (g.naturalWidth) { tc.getContext('2d').drawImage(g, 0, 0, T, T); c.fillStyle = c.createPattern(tc, 'repeat'); } else c.fillStyle = '#6f9e4e';
      c.fillRect(0, 0, v.pw, v.ph); c.setTransform(v.scale, 0, 0, v.scale, v.hx * v.scale, 0);
      const r = rng(this.lv.n * 31 + 3), d = this.world.decor, put = [], bot = this.by + m.H * CELL + 14; // scenery above and below the tray
      for (let k = 0; k < 900 && put.length < 46; k++) {
        const big = r() < .22, w = big ? 54 : 34 + r() * 12, x = -v.hx + r() * (540 + v.hx * 2), y = r() < .5 ? v.top + 128 + r() * (this.by - v.top - 128) : bot + r() * (v.Hs - bot - 170);
        if ((y + w * .5 > this.by - 14 && y - w * .5 < bot) || put.some(q => Math.hypot(q.x - x, q.y - y) < (q.w + w) * .5)) continue;
        const list = big && d.houses.length ? d.houses : d.trees; put.push({ x, y, w, key: `d_${this.world.id}_${list[Math.floor(r() * list.length)]}` });
      }
      put.sort((a, b) => a.y - b.y).forEach(q => drawImg(c, q.key, q.x, q.y, q.w, { shadow: 6 }));
      const X = this.bx - 12, Y = this.by - 12, WW = m.W * CELL + 24, HH = m.H * CELL + 24;
      c.save(); c.shadowColor = 'rgba(20,12,4,.55)'; c.shadowBlur = 16; c.shadowOffsetY = 7; rr(c, X, Y, WW, HH, 20); c.fillStyle = '#7a4a22'; c.fill(); c.restore();
      const lg = c.createLinearGradient(0, Y, 0, Y + HH); lg.addColorStop(0, '#a56a34'); lg.addColorStop(1, '#6b3d18'); rr(c, X, Y, WW, HH, 20); c.fillStyle = lg; c.fill();
      c.lineWidth = 4; c.strokeStyle = '#e0ac4c'; c.stroke(); rr(c, X + 6, Y + 6, WW - 12, HH - 12, 14); c.fillStyle = '#4a2a14'; c.fill();
      for (let i = 0; i < m.N; i++) if (!m.hole[i]) { const [x, y] = this.at(i); rr(c, x - CELL / 2 + 1.5, y - CELL / 2 + 1.5, CELL - 3, CELL - 3, 11); c.fillStyle = (i + Math.floor(i / m.W)) % 2 ? '#f3e1bb' : '#e6cd9c'; c.fill(); }
      for (const [x, y] of [[X + 9, Y + 9], [X + WW - 9, Y + 9], [X + 9, Y + HH - 9], [X + WW - 9, Y + HH - 9]]) { c.beginPath(); c.arc(x, y, 5, 0, 7); c.fillStyle = '#ffd97a'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#7a4a10'; c.stroke(); }
    });
    this.static = cv;
  }
  at(i) { return [this.bx + (i % this.m.W + .5) * CELL, this.by + (Math.floor(i / this.m.W) + .5) * CELL]; }
  // ---------- input ----------
  cellAt(ev) {
    const r = this.canvas.getBoundingClientRect(), v = this.v, x = (ev.clientX - r.left) * v.dpr / v.scale - v.hx, y = (ev.clientY - r.top) * v.dpr / v.scale;
    if (this.pz && Math.hypot(x - this.pz[0], y - this.pz[1]) < 34) return -2;
    const cx = Math.floor((x - this.bx) / CELL), cy = Math.floor((y - this.by) / CELL); return cx < 0 || cy < 0 || cx >= this.m.W || cy >= this.m.H ? -1 : cy * this.m.W + cx;
  }
  down(ev) {
    ev.preventDefault(); const i = this.cellAt(ev);
    if (i === -2) { if (!this.endSent) { sfx('button'); this.opts.onPause(); } return; }
    if (this.paused || this.busy || this.endSent) return;
    if (i < 0 || !this.m.cells[i]) { this.sel = -1; return; }
    if (this.sel >= 0 && this.m.adj(this.sel, i)) { const a = this.sel; this.sel = -1; this.play(a, i); return; }
    this.sel = this.sel === i ? -1 : i; this.press = { i, x: ev.clientX, y: ev.clientY }; sfx('tap', .5);
  }
  drag(ev) {
    const p = this.press; if (!p || this.paused || this.busy || this.endSent) return;
    const dx = ev.clientX - p.x, dy = ev.clientY - p.y, lim = CELL * .32 * this.v.scale / this.v.dpr; if (Math.max(Math.abs(dx), Math.abs(dy)) < lim) return;
    const W = this.m.W, x = p.i % W, h = Math.abs(dx) > Math.abs(dy); let j = -1;
    if (h) { if (dx > 0 && x < W - 1) j = p.i + 1; if (dx < 0 && x > 0) j = p.i - 1; } else j = p.i + (dy > 0 ? W : -W);
    this.press = null; this.sel = -1; if (j >= 0 && j < this.m.N) this.play(p.i, j);
  }
  // ---------- animation ----------
  tween(sec, fn) { return new Promise(res => { this.tw = this.tw || []; this.tw.push({ t: 0, sec, fn, res }); }); }
  async play(a, b) {
    const m = this.m, A = m.cells[a], B = m.cells[b]; if (!A || !B) return;
    this.busy = true; this.idle = 0; this.hint = null;
    const sa = this.shown.get(A.id), sb = this.shown.get(B.id), pa = [sa.x, sa.y], pb = [sb.x, sb.y], slide = (s, f, g, k) => { s.x = f[0] + (g[0] - f[0]) * k; s.y = f[1] + (g[1] - f[1]) * k; };
    const phases = m.move(a, b); sfx('switch', .6, 1.2);
    await this.tween(.13, k => { slide(sa, pa, pb, ease(k)); slide(sb, pb, pa, ease(k)); });
    if (!phases) { sfx('locked', .5); await this.tween(.13, k => { slide(sa, pb, pa, ease(k)); slide(sb, pa, pb, ease(k)); }); this.busy = false; return; }
    this.movesShown = m.moves; await this.run(phases);
    if (m.won()) { this.endSent = true; const st = stars(m), left = m.moves; if (left > 0) await this.run(m.finale()); await this.wait(.6); if (this.running) this.opts.onEnd({ win: true, stars: st, left }); return; }
    if (m.moves <= 0) { this.endSent = true; await this.wait(.5); if (this.running) this.opts.onEnd({ win: false }); return; }
    this.busy = false;
  }
  wait(s) { return this.tween(s, () => {}); }
  addMoves(n) { this.m.moves += n; this.movesShown = this.m.moves; this.endSent = false; this.busy = false; this.setPaused(false); }
  async run(phases) {
    let chain = 0;
    for (const ph of phases) {
      if (!this.running || !ph) return;
      if (ph.type === 'clear') {
        chain++; const gone = ph.gone.map(g => this.shown.get(g.p.id)).filter(Boolean);
        sfx('deliver', .55, Math.min(2, .95 + chain * .1)); if (ph.fx.length) { haptic('medium'); this.shake = .25; } else haptic('light');
        for (const f of ph.fx) this.addEffect(f);
        for (const g of ph.gone) { const [x, y] = this.at(g.i); for (let q = 0; q < 5; q++) { const an = Math.random() * 6.28, sp = 50 + Math.random() * 110; this.fx.push({ k: 'dot', x, y, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - 40, t: 0, life: .5, col: g.p.s === GOLD ? '#ffd84a' : HEX[g.p.c] }); } }
        for (const q of ph.crates) { this.crateShown[q.i] = q.left; const [x, y] = this.at(q.i); this.fx.push({ k: 'smoke', x, y, t: 0, life: .5 }); sfx('crash', .25, 1.5); }
        for (const i of ph.ice) { this.iceShown[i] = Math.max(0, this.iceShown[i] - 1); sfx('ice', .4); }
        for (const q of ph.collected) { const gi = this.m.goals.findIndex(g => g.t === q.t && (q.t !== 'c' || g.c === q.c)); if (gi >= 0) { const [x, y] = this.at(q.i); this.fx.push({ k: 'fly', x, y, gi, key: q.t === 'c' ? 'm_' + PIECES[q.c] : q.t === 'crate' ? 'm_crate' : null, t: -Math.random() * .12, life: .5 }); } }
        for (const q of ph.made) { const [x, y] = [q.i % this.m.W, Math.floor(q.i / this.m.W)]; this.shown.set(q.p.id, { p: q.p, x, y, a: 1, z: 0 }); }
        if (chain === 3 || chain === 5) { this.cheer = { t: 0, s: t(chain === 3 ? 'm_cheer1' : 'm_cheer2') }; sfx('star', .6); }
        const made = ph.made.map(q => this.shown.get(q.p.id));
        await this.tween(ph.fx.length ? .34 : .2, k => { gone.forEach(s => { s.z = k < .3 ? 1 + k * .5 : 1.15 * (1 - (k - .3) / .7); s.a = 1 - k * .5; }); made.forEach(s => { s.z = ease(k) * (1 + .25 * Math.sin(k * 3.14)); }); });
        ph.gone.forEach(g => this.shown.delete(g.p.id)); made.forEach(s => { s.z = 1; });
      } else if (ph.type === 'fall') {
        if (!ph.ticks) continue; const W = this.m.W, pos = i => [((i % W) + W) % W, Math.floor(i / W)];
        const list = ph.moves.map(mv => { let s = this.shown.get(mv.p.id); if (!s) { s = { p: mv.p, x: 0, y: -9, a: 1, z: 1 }; this.shown.set(mv.p.id, s); } return { s, path: mv.path.map(([tk, i]) => [tk, ...pos(i)]) }; });
        const total = ph.ticks * TICK + .1;
        await this.tween(total, k => {
          const tk = k * total / TICK;
          for (const { s, path } of list) {
            let q = 0; while (q < path.length - 1 && path[q + 1][0] <= tk) q++;
            const a = path[q], b = path[Math.min(q + 1, path.length - 1)], u = b[0] > a[0] ? Math.max(0, Math.min(1, (tk - a[0]) / (b[0] - a[0]))) : 0;
            s.x = a[1] + (b[1] - a[1]) * u; s.y = a[2] + (b[2] - a[2]) * u;
            const land = tk - path[path.length - 1][0]; s.sq = land > 0 && land < 2 ? Math.sin(land * 1.57) * .12 : 0; if (tk < path[0][0]) s.y = path[0][2];
          }
        });
        list.forEach(({ s }) => { s.sq = 0; });
      } else if (ph.type === 'convert') {
        sfx('horn', .5); this.cheer = { t: 0, s: t('m_finale') };
        await this.tween(.45, k => { ph.made.forEach(i => { const s = this.shown.get(this.m.cells[i]?.id); if (s) s.z = 1 + .25 * Math.sin(k * 3.14); }); });
      } else if (ph.type === 'shuffle') {
        this.cheer = { t: 0, s: t('m_shuffle') }; sfx('whoosh', .6); const all = [...this.shown.values()];
        await this.tween(.25, k => all.forEach(s => { s.z = 1 - k; })); this.sync(); const nw = [...this.shown.values()]; await this.tween(.25, k => nw.forEach(s => { s.z = k; }));
      }
    }
    this.sync(); this.crateShown = this.m.crate.slice(); this.iceShown = this.m.ice.slice();
  }
  addEffect(f) {
    const [x, y] = this.at(f.i);
    if (f.k === 'row' || f.k === 'col') { sfx('whoosh', .7); this.fx.push({ k: 'train', x, y, horiz: f.k === 'row', c: PIECES[f.c], t: 0, life: .42 }); }
    else if (f.k === 'bomb') { sfx('crash', .6, 1.1); this.fx.push({ k: 'boom', x, y, r: f.r, t: 0, life: .45 }); }
    else { sfx('horn', .6); const ts = f.all ? this.m.cells.map((_, i) => i).filter((_, i) => i % 3 === 0) : f.targets; for (const i of ts) { const [q, w] = this.at(i); this.fx.push({ k: 'beam', x, y, tx: q, ty: w, t: 0, life: .4 }); } }
  }
  frame(ts) {
    if (!this.running) return; requestAnimationFrame(this.frame);
    const dt = Math.min(.05, (ts - this.last) / 1000); this.last = ts;
    if (this.paused) { if (this.drawn) return; } else {
      this.now += dt; if (!this.busy && !this.endSent) { this.idle += dt; if (this.idle > 4 && !this.hint) { const mv = this.m.allMoves(); let b = null, bs = -1; for (const q of mv) { const s = this.m.score(q); if (s > bs) { bs = s; b = q; } } this.hint = b; } }
      const tw = this.tw || []; this.tw = [];
      for (const w of tw) { w.t += dt; const k = Math.min(1, w.t / w.sec); w.fn(k); if (k >= 1) w.res(); else this.tw.push(w); }
    }
    this.draw(this.paused ? 0 : dt); this.drawn = true;
  }
  drawPiece(c, s) {
    const x = this.bx + (s.x + .5) * CELL, y = this.by + (s.y + .5) * CELL; if (s.z <= 0) return;
    const { p } = s; c.save(); c.translate(x, y); if (s.sq) c.scale(1 + s.sq, 1 - s.sq); if (s.z !== 1) c.scale(s.z, s.z); c.globalAlpha = s.a;
    if (this.hint && !this.busy) { const i = Math.round(s.y) * this.m.W + Math.round(s.x); if (i === this.hint.a || i === this.hint.b) c.rotate(Math.sin(this.now * 9) * .1); }
    if (p.s === GOLD) { glow(c, 0, 0, 40 + 4 * Math.sin(this.now * 5), '#ffe14a', .9); drawImg(c, 'm_gold', 0, 0, 56, { shadow: 3 }); }
    else {
      if (p.s) glow(c, 0, 0, 38, '#fff3b0', .55 + .3 * Math.sin(this.now * 6));
      if (p.s === BOMB) drawImg(c, 'm_ring', 0, 0, 62, { rot: this.now * .8 });
      drawImg(c, 'm_' + PIECES[p.c], 0, 0, p.s === BOMB ? 42 : p.s ? 48 : 54, { shadow: 3 });
      if (p.s === ROW || p.s === COL) { const q = 1 + .08 * Math.sin(this.now * 7); drawImg(c, 'm_arrows', 0, 0, 62, { zoom: q, rot: p.s === COL ? Math.PI / 2 : 0 }); }
    }
    c.restore();
  }
  draw(dt) {
    const c = this.ctx, v = this.v, m = this.m; let sx = 0, sy = 0;
    if (this.shake > 0) { this.shake -= dt; const a = this.shake * 16; sx = (Math.random() - .5) * a; sy = (Math.random() - .5) * a; }
    c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(this.static, sx * v.scale, sy * v.scale); c.setTransform(v.scale, 0, 0, v.scale, (v.hx + sx) * v.scale, sy * v.scale);
    c.save(); c.beginPath(); c.rect(this.bx - 4, this.by - 4, m.W * CELL + 8, m.H * CELL + 8); c.clip();
    for (let i = 0; i < m.N; i++) if (this.iceShown[i]) { const [x, y] = this.at(i); rr(c, x - 29, y - 29, 58, 58, 11); c.fillStyle = 'rgba(120,200,255,.75)'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = '#eaf8ff'; c.stroke(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.moveTo(x - 22, y - 6); c.lineTo(x - 6, y - 22); c.moveTo(x + 8, y + 22); c.lineTo(x + 22, y + 8); c.stroke(); }
    if (this.sel >= 0) { const [x, y] = this.at(this.sel); rr(c, x - 29, y - 29, 58, 58, 11); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill(); c.lineWidth = 3.5; c.strokeStyle = '#ffb21e'; c.stroke(); }
    for (const s of this.shown.values()) this.drawPiece(c, s);
    for (let i = 0; i < m.N; i++) if (this.crateShown[i]) { const [x, y] = this.at(i); drawImg(c, this.crateShown[i] > 1 || !this.lv.crates.some(q => q[0] === i && q[1] > 1) ? 'm_crate' : 'm_crate1', x, y, 60, { shadow: 3 }); }
    c.restore();
    const keep = [];
    for (const f of this.fx) {
      f.t += dt; if (f.t >= f.life) { if (f.k === 'fly') { this.goalsShown[f.gi] = Math.max(0, this.goalsShown[f.gi] - 1); (this.pop = this.pop || {})[f.gi] = .25; } continue; } keep.push(f); if (f.t < 0) continue; const k = f.t / f.life;
      if (f.k === 'dot') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 420 * dt; c.globalAlpha = 1 - k; c.fillStyle = f.col; c.beginPath(); c.arc(f.x, f.y, 5 * (1 - k * .6), 0, 7); c.fill(); c.globalAlpha = 1; }
      else if (f.k === 'train') { // an express train races across the row / column
        const d = -360 + k * 720; c.save(); c.translate(f.x, f.y); if (!f.horiz) c.rotate(Math.PI / 2); c.globalAlpha = .5 * (1 - k); c.fillStyle = '#fff6c8'; c.fillRect(-540, -22, 1080, 44); c.globalAlpha = 1;
        for (const g of [1, -1]) { c.save(); c.scale(g, 1); drawImg(c, `${this.world.train}_${f.c}_c`, d - 92, 0, 78, { h: 32, flip: true }); drawImg(c, `${this.world.train}_${f.c}_l`, d, 0, 110, { h: 32, flip: true }); c.restore(); } c.restore();
      } else if (f.k === 'boom') { glow(c, f.x, f.y, (f.r + .6) * CELL * (.6 + k * .8), '#ffb04a', 1 - k); drawImg(c, 'boom', f.x, f.y, 150, { zoom: (.5 + k * .7) * f.r ** .6, alpha: 1 - k * k }); }
      else if (f.k === 'smoke') drawImg(c, 'boom', f.x, f.y, 70, { zoom: .5 + k * .6, alpha: (1 - k) * .8 });
      else if (f.k === 'beam') { const q = Math.min(1, k * 2); c.globalAlpha = 1 - k; c.strokeStyle = '#ffe14a'; c.lineWidth = 6 * (1 - k) + 1; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x + (f.tx - f.x) * q, f.y + (f.ty - f.y) * q); c.stroke(); c.globalAlpha = 1; glow(c, f.tx, f.ty, 34 * q, '#ffe14a', 1 - k); }
      else if (f.k === 'fly') { const [gx, gy] = this.slot ? this.slot(f.gi) : [270, v.Hs], q = ease(k), x = f.x + (gx - f.x) * q, y = f.y + (gy - f.y) * q - Math.sin(k * 3.14) * 50; if (f.key) drawImg(c, f.key, x, y, 54, { zoom: 1 - q * .35 }); else glow(c, x, y, 22, '#8fd4ff', 1); }
    }
    this.fx = keep;
    c.setTransform(v.scale, 0, 0, v.scale, v.hx * v.scale, 0); this.hud(c, dt);
    if (this.cheer) { this.cheer.t += dt; const k = this.cheer.t / 1.1; if (k >= 1) this.cheer = null; else { c.save(); c.translate(270, this.by + m.H * CELL * .45 - k * 30); const z = k < .15 ? k / .15 : 1; c.scale(z, z); txt(c, this.cheer.s, 0, 0, 44, '#ffe14a', '#5a2208', 10, k > .7 ? (1 - k) / .3 : 1); c.restore(); } }
  }
  hud(c, dt) {
    const v = this.v, m = this.m, TB = 548, k = TB / 2308, top = v.top + 2, tb = (x, y) => [270 - TB / 2 + x * k, top + y * k];
    drawImg(c, 'ust', 270, top + TB * 545 / 2308 / 2, TB, { shadow: 6 });
    const pz = tb(236, 333); drawImg(c, 'pause', pz[0], pz[1], 52); this.pz = pz;
    const tt = tb(1152, 150); txt(c, t('level') + ' ' + this.lv.n, tt[0], tt[1] + 8, 21, '#5a2e12', null);
    const st = stars({ moves: this.movesShown, lv: this.lv }); for (let i = 0; i < 3; i++) drawImg(c, i < st ? 'star' : 'star_off', tt[0] - 34 + i * 34, tb(0, 395)[1], i === 1 ? 30 : 26);
    const g0 = tb(1690, 285), g1 = tb(2190, 385), tot = m.goals.reduce((a, g) => a + g.n, 0), left = this.goalsShown.reduce((a, b) => a + b, 0), fr = 1 - left / tot, h = g1[1] - g0[1] - 6;
    if (fr > 0) { const w = Math.max(h, (g1[0] - g0[0] - 6) * fr); rr(c, g0[0] + 3, g0[1] + 3, w, h, h / 2); c.fillStyle = '#5cc04a'; c.fill(); }
    txt(c, '%' + Math.round(fr * 100), (g0[0] + g1[0]) / 2, g1[1] - 6, 13, '#fff', '#2a1608', 4); txt(c, t('m_name'), (g0[0] + g1[0]) / 2, g0[1] - 8, 14, '#ffe9a8', '#3b2210', 4);
    const BW = 548, BH = BW * 734 / 2270, BY = v.Hs - v.bot - BH + 4, q = BW / 2270, bp = (x, y) => [270 - BW / 2 + x * q, BY + y * q];
    drawImg(c, 'alt', 270, BY + BH / 2, BW, { shadow: 6 }); const hh = bp(1135, 85); txt(c, t('m_goals'), hh[0], hh[1] + 5, 13, '#ffe9a8', '#1d2a2a', 4);
    const X = [305, 690, 1078, 1465]; this.slot = i => bp(X[i], 360);
    m.goals.forEach((g, i) => {
      const [x, y] = this.slot(i), n = this.goalsShown[i]; let z = 1; if (this.pop && this.pop[i] > 0) { this.pop[i] -= dt; z = 1 + Math.max(0, this.pop[i]) * .9; }
      if (g.t === 'ice') { rr(c, x - 24, y - 24, 48, 48, 10); c.fillStyle = '#8fd4ff'; c.fill(); c.lineWidth = 3; c.strokeStyle = '#eaf8ff'; c.stroke(); } else drawImg(c, g.t === 'crate' ? 'm_crate' : 'm_' + PIECES[g.c], x, y, 58, { zoom: z });
      if (n > 0) txt(c, String(n), x, y + 48, 21, '#fff', '#1d2a2a', 5); else drawImg(c, 'check', x, y + 40, 28);
    });
    const mv = bp(2010, 400); txt(c, String(this.movesShown), mv[0], mv[1] + 8, 42, this.movesShown <= 3 ? '#ff8a7a' : '#ffe9a8', '#1d2a2a', 7); txt(c, t('m_moves'), mv[0], mv[1] + 34, 13, '#fff', '#1d2a2a', 4);
  }
}
