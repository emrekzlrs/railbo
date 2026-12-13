// Deterministic game simulation (shared by the game and the level validator).
import { Net, LL, LC, GAP, LEN, MOUTH_X } from './net.js';

export const DT = 1 / 60;
const ACC = 130, CAR_V = 95, CROSS_AUTO_OPEN = 7;

export class Sim {
  constructor(lv, opts = {}) {
    this.lv = lv; this.net = new Net(lv);
    this.t = 0; this.events = [];
    this.rain = lv.weather === 'rain';
    this.V = lv.V * (this.rain ? 1.15 : 1);
    this.BRAKE = this.rain ? 95 : 140;
    this.swState = lv.links.map((_, i) => (lv.init && lv.init[i]) ? 1 : 0);
    this.ice = lv.links.map((_, i) => !!(lv.frozen && lv.frozen.includes(i)));
    this.tapsLeft = lv.taps;
    this.tapsUsed = 0;
    this.signals = lv.entries.map(() => 1); // 1 = green
    this.queue = lv.trains.map((tr, i) => ({ ...tr, i })).sort((a, b) => a.t - b.t);
    this.trains = [];
    this.delivered = 0; this.wrong = 0; this.lost = 0; this.resolved = 0;
    this.total = lv.trains.length;
    this.crashed = null; this.done = false; this.win = false;
    this.cows = (lv.cows || []).map((c, i) => ({ ...c, id: i, state: 'wait', tt: 0 }));
    this.cross = lv.crossing ? { ...lv.crossing, closedAt: -99, closed: false, cars: lv.crossing.cars.map((t, i) => ({ t, i, y: null, done: false })) } : null;
    this.tips = (lv.tips || []).map(x => ({ ...x, used: false }));
    this.coinsTip = 0;
    this.invuln = 0;
    this.noCollide = !!opts.noCollide;
  }
  emit(type, data = {}) { this.events.push({ type, t: this.t, ...data }); }

  // ---------- player input ----------
  tapSwitch(id) {
    if (this.done) return 'done';
    if (this.locked(id)) { this.emit('locked', { id }); return 'locked'; }
    if (this.tapsLeft <= 0) { this.emit('notaps', { id }); return 'notaps'; }
    this.tapsLeft--; this.tapsUsed++;
    if (this.ice[id]) { this.ice[id] = false; this.emit('ice', { id }); return 'ice'; }
    this.swState[id] ^= 1; this.emit('switch', { id, state: this.swState[id] });
    return 'ok';
  }
  tapSignal(e) { if (this.done) return; this.signals[e] ^= 1; this.emit('signal', { e, state: this.signals[e] }); }
  tapCow(id) {
    const c = this.cows[id]; if (!c || (c.state !== 'in' && c.state !== 'on')) return;
    c.state = 'out'; c.tt = 0; this.emit('cow', { id });
  }
  tapCrossing() {
    const c = this.cross; if (!c || this.done) return;
    c.closed = !c.closed; c.closedAt = this.t; this.emit('barrier', { closed: c.closed });
  }
  locked(id) {
    for (const tr of this.trains) {
      for (const p of tr.passed) if (p.id === id && tr.s - LEN < p.sClear && tr.s >= p.sDiv - 0.01) return true;
      // also lock if a train head is within 6px before the decision point on this switch
      if (tr.next && tr.next.id === id && tr.s > tr.nextS - 6) return true;
    }
    return false;
  }

  // ---------- stepping ----------
  step(dt = DT) {
    if (this.done) return;
    this.t += dt; if (this.invuln > 0) this.invuln -= dt;
    this.spawn();
    for (const tr of this.trains) this.moveTrain(tr, dt);
    this.updateCows(dt); this.updateCross(dt);
    // remove finished trains
    this.trains = this.trains.filter(tr => !(tr.arrived && this.t - tr.arrivedAt > 0.75));
    if (!this.noCollide && this.invuln <= 0) this.collide();
    if (!this.done && this.resolved >= this.total && this.trains.length === 0) {
      this.done = true; this.win = this.wrong < 3; this.emit(this.win ? 'win' : 'fail', { reason: 'wrong' });
    }
  }
  spawn() {
    while (this.queue.length && this.queue[0].t <= this.t) {
      const q = this.queue[0];
      // wait until the entry is clear (previous train from same tunnel has moved on)
      const blocked = this.trains.some(tr => tr.entry === q.entry && tr.s - LEN < 26);
      if (blocked) { q.t = this.t + 0.05; this.queue.sort((a, b) => a.t - b.t); if (this.queue[0] === q) return; continue; }
      this.queue.shift();
      const tr = { i: q.i, entry: q.entry, color: q.color, taken: [], passed: [], s: 0, v: this.V, arrived: false, row: q.entry, x: -150 };
      tr.path = this.net.path(q.entry, tr.taken);
      this.setNext(tr);
      this.trains.push(tr); this.emit('spawn', { i: tr.i });
    }
  }
  setNext(tr) {
    const xFrom = tr.passed.length ? tr.lastX : -1e9;
    const s = this.net.nextSwitch(tr.row, xFrom);
    tr.next = s; tr.nextS = s ? tr.path.sAtX(s.xd) : Infinity;
  }
  moveTrain(tr, dt) {
    if (tr.arrived) return;
    // target speed: hold at red signal (stop head just inside tunnel)
    const ei = this.lv.entries.indexOf(tr.entry);
    let vmax = this.V;
    const sSig = tr.path.sAtX(MOUTH_X - 8);
    if (this.signals[ei] === 0 && tr.s < sSig + 0.5) {
      const d = Math.max(0, sSig - tr.s); vmax = Math.min(vmax, Math.sqrt(2 * this.BRAKE * d));
    }
    const dStop = tr.path.sStop - tr.s;
    vmax = Math.min(vmax, Math.sqrt(2 * this.BRAKE * Math.max(0, dStop)) + 4);
    if (tr.v < vmax) tr.v = Math.min(vmax, tr.v + ACC * dt); else tr.v = vmax;
    let ns = tr.s + tr.v * dt;
    // switch decisions
    while (tr.next && ns >= tr.nextS) {
      const s = tr.next, st = this.swState[s.id];
      if (st === 1) {
        tr.taken = tr.taken.concat([s.id]); tr.path = this.net.path(tr.entry, tr.taken); tr.row = s.to; tr.lastX = s.xm;
      } else tr.lastX = s.xd;
      tr.passed.push({ id: s.id, sDiv: tr.nextS, sClear: tr.path.sAtX(s.xm) });
      this.emit('decide', { i: tr.i, id: s.id, state: st });
      this.setNext(tr);
    }
    if (ns >= tr.path.sStop - 0.5 || (dStop < 1.5 && tr.v < 6)) {
      ns = Math.min(ns, tr.path.sStop); tr.arrived = true; tr.arrivedAt = this.t; tr.v = 0;
      const color = this.net.rowColor[tr.path.endRow];
      this.resolved++;
      if (color === tr.color) {
        this.delivered++;
        let tip = 0;
        for (const tp of this.tips) if (!tp.used && tp.color === color && this.t >= tp.t && this.t <= tp.t + tp.dur) { tp.used = true; tip = tp.coins || 15; }
        this.coinsTip += tip;
        this.emit('deliver', { i: tr.i, color, tip });
      } else {
        this.wrong++; this.emit('wrong', { i: tr.i, color, want: tr.color });
        if (this.wrong >= 3) { this.done = true; this.win = false; this.emit('fail', { reason: 'wrong' }); }
      }
    }
    tr.s = ns;
  }
  // sample points along a train (for collision + rendering)
  points(tr) {
    const p = tr.path, s = tr.s;
    return [p.at(s - 3), p.at(s - LL * 0.5), p.at(s - LL + 3), p.at(s - LL - GAP - LC * 0.5), p.at(s - LEN + 3)];
  }
  collide() {
    const vis = this.trains.filter(tr => tr.s - LEN > 0 || tr.path.at(tr.s)[0] > MOUTH_X - 4);
    const pts = vis.map(tr => this.points(tr));
    for (let a = 0; a < vis.length; a++) for (let b = a + 1; b < vis.length; b++) {
      for (const p of pts[a]) for (const q of pts[b]) {
        const dx = p[0] - q[0], dy = p[1] - q[1];
        if (dx * dx + dy * dy < 11 * 11) { this.crash('train', [vis[a].i, vis[b].i], [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]); return; }
      }
    }
    for (const c of this.cows) if (c.state === 'on' || (c.state === 'in' && c.tt > 0.4) || (c.state === 'out' && c.tt < 0.3)) {
      const y = this.net.ys[c.row];
      for (let a = 0; a < vis.length; a++) for (const p of pts[a]) {
        if (Math.abs(p[0] - c.x) < 15 && Math.abs(p[1] - y) < 12) { this.crash('cow', [vis[a].i], [c.x, y]); return; }
      }
    }
    if (this.cross) {
      const c = this.cross, y = this.net.ys[c.row];
      for (const car of c.cars) if (car.y !== null && !car.done && Math.abs(car.y - y) < 15) {
        for (let a = 0; a < vis.length; a++) for (const p of pts[a]) {
          if (Math.abs(p[0] - c.x) < 17 && Math.abs(p[1] - y) < 10) { this.crash('car', [vis[a].i], [c.x, y]); return; }
        }
      }
    }
  }
  crash(kind, ids, at) {
    if (this.done) return;
    this.crashed = { kind, ids, at }; this.done = true; this.win = false;
    this.emit('crash', { kind, ids, at });
  }
  // continue after a crash (revive): remove trains involved, short invulnerability
  revive() {
    if (!this.crashed) return;
    const ids = this.crashed.ids;
    for (const id of ids) {
      const tr = this.trains.find(t => t.i === id);
      if (tr && !tr.arrived) { this.lost++; this.resolved++; }
    }
    this.trains = this.trains.filter(t => !ids.includes(t.i));
    if (this.crashed.kind === 'cow') this.cows.forEach(c => { if (c.state !== 'gone') { c.state = 'out'; c.tt = 0; } });
    this.crashed = null; this.done = false; this.invuln = 2.0;
    this.emit('revive');
  }
  updateCows(dt) {
    for (const c of this.cows) {
      if (c.state === 'wait' && this.t >= c.t) { c.state = 'in'; c.tt = 0; this.emit('cowin', { id: c.id }); }
      c.tt += dt;
      if (c.state === 'in' && c.tt > 0.9) { c.state = 'on'; }
      if (c.state === 'out' && c.tt > 0.9) c.state = 'gone';
    }
  }
  updateCross(dt) {
    const c = this.cross; if (!c) return;
    if (c.closed && this.t - c.closedAt > 2.0) {
      const yr = this.net.ys[c.row];
      const near = this.trains.some(tr => { const h = tr.path.at(tr.s), tl = tr.path.at(tr.s - LEN);
        return (Math.abs(h[1] - yr) < 30 || Math.abs(tl[1] - yr) < 30) && h[0] > c.x - 70 && tl[0] < c.x + 30; });
      if (!near || this.t - c.closedAt > 12) { c.closed = false; this.emit('barrier', { closed: false, auto: true }); }
    }
    const y = this.net.ys[c.row], y0 = y - 78, y1 = y + 78, stopY = y - 27;
    const active = c.cars.filter(k => k.y !== null && !k.done).sort((a, b) => b.y - a.y);
    for (const k of c.cars) if (k.y === null && !k.done && this.t >= k.t) {
      // spawn only if space
      if (!active.some(o => o.y < y0 + 36)) { k.y = y0; active.push(k); }
    }
    active.sort((a, b) => b.y - a.y);
    let limit = Infinity;
    for (const k of active) {
      let target = k.y + CAR_V * dt;
      if (c.closed && k.y <= stopY) target = Math.min(target, stopY);
      target = Math.min(target, limit - 34);
      k.y = Math.max(k.y, target); limit = k.y;
      if (k.y > y1) k.done = true;
    }
  }
  stars() { return this.wrong === 0 ? 3 : this.wrong === 1 ? 2 : 1; }
}
