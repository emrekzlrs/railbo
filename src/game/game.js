// Game screen: runs a level (simulation + rendering + HUD + input)
import { Sim, DT } from '../engine/sim.js';
import { MOUTH_X, LEN, COLOR_HEX } from '../engine/net.js';
import { Board, drawImg, txt, rr } from './render.js';
import { preload, sfx, meta } from '../assets.js';
import { WORLDS, COLOR_INDEX } from '../worlds.js';
import { t, placeName } from '../i18n.js';
import { S, save } from '../state.js';
import { haptic } from '../native.js';
import { Recorder } from './recorder.js';

export class Game {
  constructor(root, lv, opts) {
    this.root = root; this.lv = lv; this.opts = opts; // opts: {onEnd, onPause, onNeedTaps, onIntro}
    this.sim = new Sim(lv);
    this.board = new Board(lv, this.sim, S.skin, opts.gold);
    this.canvas = document.createElement('canvas'); this.canvas.className = 'gamecv';
    root.appendChild(this.canvas);
    this.ctx = this.canvas.getContext('2d');
    this.running = false; this.paused = true; this.acc = 0; this.last = 0; this.now = 0;
    this.board.ripples = {};
    this.hintUntil = lv.n <= 2 ? 40 : 0;
    this.endSent = false;
    this.pillUntil = lv.weather ? 5 : 0;
    this.resize = this.resize.bind(this); this.frame = this.frame.bind(this);
    this.onDown = this.onDown.bind(this);
    window.addEventListener('resize', this.resize);
    this.canvas.addEventListener('pointerdown', this.onDown);
    this.rec = new Recorder();
    this.preview = opts.preview ?? 4; this.shield = !!opts.shield; this.slow = !!opts.slow;
    if (opts.deice) this.sim.ice = this.sim.ice.map(() => false);
    if (opts.taps) this.sim.tapsLeft += opts.taps;
    this.streak = 0; this.bestStreak = 0; this.combo15 = 0; this.comboFx = 0; this.crashes = 0;
  }
  get comboMult() { return this.bestStreak >= 10 ? 2 : this.bestStreak >= 7 ? 1.5 : this.bestStreak >= 4 ? 1.2 : 1; }
  setPreview(n) { this.preview = n; this.drawn = false; }
  async start() {
    await preload(this.board.allKeys());
    this.resize();
    this.running = true; this.paused = false; this.last = performance.now();
    requestAnimationFrame(this.frame);
  }
  destroy() {
    this.running = false; window.removeEventListener('resize', this.resize);
    this.rec.stop(); this.canvas.remove();
  }
  setPaused(p) { this.paused = p; if (!p) this.last = performance.now(); }
  safeInsets() {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;top:0;left:0;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);visibility:hidden';
    document.body.appendChild(d); const cs = getComputedStyle(d); const r = [parseFloat(cs.paddingTop) || 0, parseFloat(cs.paddingBottom) || 0]; d.remove(); return r;
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = this.root.clientWidth || window.innerWidth, vh = this.root.clientHeight || window.innerHeight;
    const pw = Math.round(vw * dpr), ph = Math.round(vh * dpr);
    this.canvas.width = pw; this.canvas.height = ph; this.canvas.style.width = vw + 'px'; this.canvas.style.height = vh + 'px';
    const scale = Math.min(pw / 540, ph / 960);
    const Ws = pw / scale, Hs = ph / scale;
    const [st, sb] = this.safeInsets();
    this.view = { pw, ph, scale, ox: (pw - 540 * scale) / 2, oy: (ph - 960 * scale) / 2, Ws, Hs, hx: (Ws - 540) / 2, top: st * dpr / scale, bot: sb * dpr / scale, dpr };
    // if screen is much taller, keep board under the HUD
    this.board.buildStatic(this.view); this.hudCv = null; this.drawn = false;
  }
  frame(ts) {
    if (!this.running) return;
    requestAnimationFrame(this.frame);
    let dt = Math.min(0.1, (ts - this.last) / 1000); this.last = ts;
    if (this.paused && this.drawn) return; // nothing moves while a dialog is open
    this.drawn = true;
    if (!this.paused) {
      this.acc += dt * (this.slow && this.sim.t < 10 ? 0.5 : 1);
      while (this.acc >= DT) { this.sim.step(DT); this.acc -= DT; }
      this.now += dt;
      this.handleEvents();
    } else dt = 0;
    this.board.hint = this.hintSwitch();
    this.board.draw(this.ctx, this.now, dt);
    this.drawHud(dt);
    if (!this.rec.r && this.sim.queue.length <= 1) this.rec.start(this.canvas);
    this.rec.capture(this.canvas);
  }
  hintSwitch() {
    if (this.hintUntil <= 0 || this.now > this.hintUntil || this.sim.tapsUsed > 0) return null;
    // first switch that the first train needs to change
    return this.sim.net.sw.length ? this.sim.net.sw[0].id : null;
  }
  // ---------- events ----------
  handleEvents() {
    const sim = this.sim, b = this.board;
    for (const e of sim.events) {
      switch (e.type) {
        case 'spawn': if (Math.random() < 0.5) sfx('horn', 0.35, 0.95 + Math.random() * 0.1); break;
        case 'switch': sfx('switch', 0.9); haptic('light'); break;
        case 'ice': sfx('ice', 0.8); haptic('light'); break;
        case 'notaps': sfx('locked', 0.7); this.opts.onNeedTaps && this.opts.onNeedTaps(); break;
        case 'signal': sfx('signal', 0.7); break;
        case 'cow': sfx('moo', 0.7); break;
        case 'cowin': sfx('moo', 0.5, 1.1); break;
        case 'barrier': if (e.closed) sfx('bell', 0.6); break;
        case 'deliver': {
          const row = sim.net.stationRow[e.color], y = sim.net.ys[row], x = sim.net.L.stopX;
          sfx('deliver', 0.8); if (e.tip) { sfx('tip', 0.7); b.addFx('coin', x - 20, y - 30, { text: '+' + e.tip }); }
          b.addFx('spark', x, y - 20); b.addFx('coin', x, y - 10); haptic('light');
          this.streak++; if (this.streak > this.bestStreak) this.bestStreak = this.streak;
          if (this.streak === 4 || this.streak === 7 || this.streak === 10) { this.comboFx = 1.4; sfx('star', 0.6, 1 + this.streak * 0.02); }
          if (this.streak === 7) this.combo15++;
          break; }
        case 'wrong': {
          const tr = sim.trains.find(q => q.i === e.i); const row = tr ? tr.path.endRow : 0, y = sim.net.ys[row];
          this.streak = 0; sfx('wrong', 0.8); haptic('medium'); b.addFx('wrong', sim.net.L.stopX, y - 26); b.shake = 0.25; break; }
        case 'crash':
          this.streak = 0; this.crashes++;
          sfx('crash', 1); haptic('heavy'); b.shake = 0.7; b.addFx('boom', e.at[0], e.at[1]);
          for (let k = 0; k < 5; k++) b.addFx('smoke', e.at[0] + (Math.random() - .5) * 30, e.at[1] + (Math.random() - .5) * 20, { k: k % 2 ? 'smoke0' : 'smoke1', t: -k * 0.15 });
          break;
        case 'revive': sfx('whoosh', 0.6); break;
      }
      if (e.type === 'crash' && this.shield && !this.endSent) { // shield booster: forgive one crash
        this.shield = false; this.endSent = true;
        setTimeout(() => { this.revive(); this.shieldMsg = 2.2; this.opts.onShield && this.opts.onShield(); }, 1100);
        continue;
      }
      if ((e.type === 'win' || e.type === 'fail' || e.type === 'crash') && !this.endSent) {
        this.endSent = true;
        const delay = e.type === 'crash' ? 1300 : e.type === 'fail' ? 900 : 700;
        setTimeout(() => this.opts.onEnd({ win: sim.win, kind: e.type, reason: e.reason || (sim.crashed && sim.crashed.kind), sim }), delay);
      }
    }
    sim.events.length = 0;
  }
  revive() { this.sim.revive(); this.endSent = false; this.setPaused(false); }
  addTaps(n) { this.sim.tapsLeft += n; this.drawn = false; }
  // ---------- input ----------
  toLogical(ev) {
    const r = this.canvas.getBoundingClientRect(), v = this.view;
    const px = (ev.clientX - r.left) * v.dpr, py = (ev.clientY - r.top) * v.dpr;
    return { bx: (px - v.ox) / v.scale, by: (py - v.oy) / v.scale, sx: px / v.scale - v.hx, sy: py / v.scale };
  }
  onDown(ev) {
    ev.preventDefault();
    const p = this.toLogical(ev), sim = this.sim, v = this.view;
    // HUD: pause button & lever box
    if (this.hud) {
      if (Math.hypot(p.sx - this.hud.pause[0], p.sy - this.hud.pause[1]) < 34) { sfx('button'); this.opts.onPause(); return; }
      const lb = this.hud.lever; if (Math.hypot(p.sx - lb[0], p.sy - lb[1]) < 40 && sim.tapsLeft <= 0) { this.opts.onNeedTaps(); return; }
      if (this.hud.hidden && this.hud.hidden.some(([x, y]) => Math.abs(p.sx - x) < 34 && Math.abs(p.sy - y) < 44)) { sfx('button'); this.opts.onPeek && this.opts.onPeek(); return; }
    }
    if (this.paused) return;
    let best = null, bd = 1e9;
    const cand = (d, lim, fn) => { if (d < lim && d < bd) { bd = d; best = fn; } };
    for (const s of sim.net.sw) cand(Math.hypot(p.bx - s.lx, p.by - s.ly), 34, () => { const r = sim.tapSwitch(s.id); if (r === 'ok' || r === 'ice') this.board.ripples[s.id] = this.now; });
    this.lv.entries.forEach((e, i) => { const [x, y] = this.board.sigPos(i); cand(Math.hypot(p.bx - x, p.by - y), 26, () => sim.tapSignal(i)); });
    for (const c of sim.cows) if (c.state === 'in' || c.state === 'on') { const y = sim.net.ys[c.row]; cand(Math.hypot(p.bx - c.x, p.by - y), 34, () => sim.tapCow(c.id)); }
    if (sim.cross) { const y = sim.net.ys[sim.cross.row]; cand(Math.hypot(p.bx - sim.cross.x, p.by - y), 46, () => sim.tapCrossing()); }
    if (best) best(); else this.board.addFx('ring', p.bx, p.by);
  }
  // ---------- HUD ----------
  // The two wooden panels are painted into a bitmap and only repainted when something on them changes.
  drawHud(dt) {
    const c = this.ctx, v = this.view, sim = this.sim, q0 = sim.queue[0];
    const sig = [sim.delivered, sim.wrong, sim.tapsLeft, sim.queue.length, q0 ? q0.i + ':' + Math.max(0, Math.ceil(q0.t - sim.t)) : '', this.preview].join('|');
    if (!this.hudCv || this.hudSig !== sig) {
      if (!this.hudCv) { this.hudCv = document.createElement('canvas'); this.hudCv.width = v.pw; this.hudCv.height = v.ph; }
      const q = this.hudCv.getContext('2d'); q.setTransform(1, 0, 0, 1, 0, 0); q.clearRect(0, 0, v.pw, v.ph); this.paintPanels(q); this.hudSig = sig;
    }
    c.setTransform(1, 0, 0, 1, 0, 0);
    const topH = Math.round((v.top + 140) * v.scale), botY = Math.floor((v.Hs - v.bot - 184) * v.scale);
    c.drawImage(this.hudCv, 0, 0, v.pw, topH, 0, 0, v.pw, topH); c.drawImage(this.hudCv, 0, botY, v.pw, v.ph - botY, 0, botY, v.pw, v.ph - botY);
    c.setTransform(v.scale, 0, 0, v.scale, v.hx * v.scale, 0);
    this.drawOverlay(c, dt);
  }
  paintPanels(c) {
    const v = this.view, sim = this.sim, lv = this.lv;
    c.setTransform(v.scale, 0, 0, v.scale, v.hx * v.scale, 0);
    // top bar
    const TBW = 548, k = TBW / 2308, top = v.top + 2;
    const tb = (px, py) => [270 - TBW / 2 + px * k, top + py * k];
    drawImg(c, 'ust', 270, top + TBW * 545 / 2308 / 2, TBW, { shadow: 6 });
    const pz = tb(236, 333); drawImg(c, 'pause', pz[0], pz[1], 52);
    const tt = tb(1152, 150); txt(c, t('level') + ' ' + lv.n, tt[0], tt[1] + 8, 21, '#5a2e12', null);
    const stars = this.sim.stars();
    for (let i = 0; i < 3; i++) drawImg(c, i < stars ? 'star' : 'star_off', tt[0] - 34 + i * 34, tb(0, 395)[1], i === 1 ? 30 : 26);
    const g0 = tb(1690, 285), g1 = tb(2190, 385);
    const frac = sim.total ? sim.delivered / sim.total : 0;
    rr(c, g0[0] + 3, g0[1] + 3, Math.max(0.001, (g1[0] - g0[0] - 6) * frac), g1[1] - g0[1] - 6, (g1[1] - g0[1] - 6) / 2); c.fillStyle = '#5cc04a'; if (frac > 0) c.fill();
    txt(c, t('deliver', sim.delivered, sim.total), (g0[0] + g1[0]) / 2, g1[1] - 6, 12, '#fff', '#2a1608', 4);
    for (let i = 0; i < 3; i++) drawImg(c, i < 3 - sim.wrong ? 'heart' : 'heart_off', g0[0] + 18 + i * 26, g0[1] - 16, 24);
    // bottom panel
    const BW = 548, BH = BW * 734 / 2270, BY = v.Hs - v.bot - BH + 4, kb = BW / 2270;
    const bp = (px, py) => [270 - BW / 2 + px * kb, BY + py * kb];
    drawImg(c, 'alt', 270, BY + BH / 2, BW, { shadow: 6 });
    const hh = bp(1135, 85); txt(c, t('next_trains'), hh[0], hh[1] + 5, 13, '#ffe9a8', '#1d2a2a', 4);
    const slots = [bp(305, 395), bp(690, 395), bp(1078, 395), bp(1465, 395)];
    const up = sim.queue.slice(0, 4);
    const fog = lv.weather === 'fog';
    const hidden = [];
    up.forEach((q, i) => {
      const [sx, sy] = slots[i];
      if (i >= this.preview) { // hidden departure: '?' ticket (tap to get binoculars)
        drawImg(c, 'ticket', sx, sy, 60, { shadow: 3, alpha: 0.55 });
        txt(c, '?', sx, sy + 2, 30, '#ffe9a8', '#4a2a14', 5);
        hidden.push([sx, sy]); return;
      }
      drawImg(c, i === 0 ? 'ticket_gold' : 'ticket', sx, sy, i === 0 ? 66 : 60, { shadow: 3 });
      rr(c, sx - 22, sy - 44, 20, 17, 5); c.fillStyle = '#4a2a14'; c.fill();
      txt(c, String.fromCharCode(65 + lv.entries.indexOf(q.entry)), sx - 12, sy - 31, 12, '#fff', null);
      const lk = this.board.trainKeys(fog ? 'grey' : q.color)[0];
      drawImg(c, lk, sx, sy - 6, 48, { flip: true, h: 13 });
      const nm = fog ? '?' : placeName(WORLDS[lv.world].names[COLOR_INDEX[q.color]]);
      txt(c, nm, sx, sy + 28, nm.length < 9 ? 10.5 : nm.length < 12 ? 9 : 7.8, '#4a2a14', null);
      if (i === 0) { const cd = Math.ceil(q.t - sim.t); if (cd > 0) { rr(c, sx + 4, sy - 46, 28, 17, 8.5); c.fillStyle = '#e2271d'; c.fill(); txt(c, cd + 's', sx + 18, sy - 33.5, 10.5, '#fff', null); } }
    });
    const lv2 = bp(2010, 420);
    drawImg(c, sim.tapsLeft > 0 ? 'lever' : 'lever_off', lv2[0], lv2[1] - 12, 56);
    txt(c, 'x' + sim.tapsLeft, lv2[0], lv2[1] + 38, 20, sim.tapsLeft <= 1 ? '#ff8a7a' : '#ffe9a8', '#1d2a2a', 5);
    this.hud = { pause: pz, lever: [lv2[0], lv2[1]], hidden };
  }
  drawOverlay(c, dt) {
    const v = this.view, sim = this.sim, lv = this.lv, top = v.top + 2, BY = v.Hs - v.bot - 548 * 734 / 2270 + 4;
    // weather pill
    if (this.now < this.pillUntil && lv.weather) {
      const a = Math.min(1, (this.pillUntil - this.now) * 2), y = top + 132;
      c.globalAlpha = a; rr(c, 14, y, 320, 40, 20); c.fillStyle = 'rgba(22,36,58,.9)'; c.fill(); c.strokeStyle = '#d9a75a'; c.lineWidth = 2; c.stroke();
      drawImg(c, lv.weather === 'night' ? 'stamp5' : 'w_' + lv.weather, 34, y + 20, 42);
      txt(c, t('w_' + lv.weather), 62, y + 17, 13, '#9fd2ff', null, 0, 1, 'left');
      txt(c, t('w_' + lv.weather + '_d'), 62, y + 33, 10.5, '#fff', null, 0, 1, 'left', 800);
      c.globalAlpha = 1;
    }
    // combo / slow motion / shield badges above the board
    const by0 = BY - 24;
    if (this.comboMult > 1 && this.streak >= 4) {
      const k = this.comboFx > 0 ? 1 + 0.25 * Math.sin(this.comboFx * 9) * this.comboFx / 1.4 : 1;
      c.save(); c.translate(270, by0); c.scale(k, k);
      rr(c, -78, -17, 156, 34, 17); c.fillStyle = 'rgba(122,31,20,.92)'; c.fill(); c.strokeStyle = '#ffd44a'; c.lineWidth = 2.5; c.stroke();
      txt(c, t('combo') + ' x' + this.comboMult, 0, 7, 19, '#ffd44a', '#3b2210', 4);
      c.restore();
    }
    if (this.comboFx > 0) this.comboFx = Math.max(0, this.comboFx - dt);
    if (this.slow && sim.t < 10) txt(c, t('slow_mo') + ' ' + Math.ceil(10 - sim.t) + 's', 270, by0 - 34, 15, '#9fd2ff', '#1d2a2a', 4);
    if (this.shieldMsg > 0) { txt(c, t('shield_used'), 270, by0 - 60, 20, '#ffe9a8', '#3b2210', 5); this.shieldMsg -= dt; }
    // tutorial hint
    if (this.board.hint !== null && this.board.hint !== undefined) {
      const s = sim.net.sw[this.board.hint];
      c.setTransform(v.scale, 0, 0, v.scale, v.ox, v.oy);
      const bob = Math.sin(this.now * 6) * 5;
      drawFinger(c, s.lx + 14, s.ly + 18 + bob);
      c.setTransform(v.scale, 0, 0, v.scale, v.hx * v.scale, 0);
      const by = BY - 96;
      drawImg(c, 'face0', 58, by + 34, 74);
      rr(c, 100, by, 420, 64, 16); c.fillStyle = 'rgba(255,255,255,.96)'; c.fill();
      wrapText(c, this.sim.tapsUsed === 0 ? t('tut1') : t('tut2'), 310, by + 26, 400, 17, 15.5);
    }
  }
}
function drawFinger(c, x, y) {
  c.save(); c.translate(x, y); c.rotate(-0.35);
  c.fillStyle = 'rgba(0,0,0,.25)'; rr(c, -4, 5, 14, 30, 7); c.fill(); rr(c, -8, 23, 34, 30, 12); c.fill();
  c.fillStyle = '#f4d3b5'; rr(c, -7, 0, 14, 30, 7); c.fill(); rr(c, -11, 18, 34, 30, 12); c.fill();
  c.fillStyle = '#fbe9da'; rr(c, -4.5, 2.5, 9, 7, 3.5); c.fill(); c.restore();
}
function wrapText(c, s, cx, y, maxW, lh, size) {
  c.font = `800 ${size}px "Fira Sans", system-ui`; const words = s.split(' '); const lines = []; let cur = '';
  for (const w of words) { const tst = cur ? cur + ' ' + w : w; if (c.measureText(tst).width > maxW - 20 && cur) { lines.push(cur); cur = w; } else cur = tst; }
  lines.push(cur);
  lines.forEach((l, i) => txt(c, l, cx, y + i * lh - (lines.length - 1) * lh / 2 + 6, size, '#4a2a14', null, 0, 1, 'center', 800));
}
