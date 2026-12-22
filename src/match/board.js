// Match-3 board logic (no drawing). Used by the game screen and by the level tuner.
// Cell values: null = empty, { c: colour 0-5, s: special, id }. Specials: 1 row, 2 column, 3 bomb, 4 gold train.
export const ROW = 1, COL = 2, BOMB = 3, GOLD = 4;

export class Match {
  constructor(lv, rand = Math.random) {
    this.lv = lv; this.W = lv.W; this.H = lv.H; this.N = lv.W * lv.H; this.rand = rand; this.nid = 1;
    this.hole = new Array(this.N).fill(false); (lv.holes || []).forEach(i => { this.hole[i] = true; });
    this.crate = new Array(this.N).fill(0); (lv.crates || []).forEach(([i, hp]) => { this.crate[i] = hp; });
    this.ice = new Array(this.N).fill(0); (lv.ice || []).forEach(([i, k]) => { this.ice[i] = k; });
    this.moves = lv.moves; this.goals = lv.goals.map(g => ({ ...g, left: g.n }));
    this.cells = new Array(this.N).fill(null);
    do { this.fill(); } while (!this.anyMove());
  }
  piece(c, s = 0) { return { c, s, id: this.nid++ }; }
  rc() { return Math.floor(this.rand() * this.lv.colors); }
  fill() {
    for (let i = 0; i < this.N; i++) {
      if (this.hole[i] || this.crate[i]) { this.cells[i] = null; continue; }
      let c, g = 0; const x = i % this.W;
      do { c = this.rc(); g++; } while (g < 40 && (
        (x > 1 && this.col(i - 1) === c && this.col(i - 2) === c) || (i >= 2 * this.W && this.col(i - this.W) === c && this.col(i - 2 * this.W) === c)));
      this.cells[i] = this.piece(c);
    }
  }
  col(i) { const p = this.cells[i]; return p && p.s !== GOLD ? p.c : -1; }
  adj(a, b) { const W = this.W; return (Math.abs(a - b) === W) || (Math.abs(a - b) === 1 && Math.floor(a / W) === Math.floor(b / W)); }
  swapCells(a, b) { const t = this.cells[a]; this.cells[a] = this.cells[b]; this.cells[b] = t; }
  // runs of 3+: [{cells:[idx], horiz, c}]
  runs() {
    const out = [], { W, H } = this;
    for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
      const c = this.col(y * W + x); let e = x + 1; while (e < W && c >= 0 && this.col(y * W + e) === c) e++;
      if (c >= 0 && e - x >= 3) out.push({ c, horiz: true, cells: Array.from({ length: e - x }, (_, k) => y * W + x + k) }); x = e;
    }
    for (let x = 0; x < W; x++) for (let y = 0; y < H;) {
      const c = this.col(y * W + x); let e = y + 1; while (e < H && c >= 0 && this.col(e * W + x) === c) e++;
      if (c >= 0 && e - y >= 3) out.push({ c, horiz: false, cells: Array.from({ length: e - y }, (_, k) => (y + k) * W + x) }); y = e;
    }
    return out;
  }
  matchAt(i) { // is cell i part of a run?
    const c = this.col(i); if (c < 0) return 0; const { W, H } = this, x = i % W, y = (i - x) / W;
    let a = x, b = x; while (a > 0 && this.col(i - (x - a) - 1) === c) a--; while (b < W - 1 && this.col(i + (b - x) + 1) === c) b++;
    let p = y, q = y; while (p > 0 && this.col((p - 1) * W + x) === c) p--; while (q < H - 1 && this.col((q + 1) * W + x) === c) q++;
    const h = b - a + 1, v = q - p + 1; return (h >= 3 ? h : 0) + (v >= 3 ? v : 0);
  }
  legal(a, b) { // would swapping do something?
    const p = this.cells[a], q = this.cells[b]; if (!p || !q || !this.adj(a, b)) return 0;
    if (p.s === GOLD || q.s === GOLD) return 20; if (p.s && q.s) return 15;
    if (p.c === q.c) return 0;
    this.swapCells(a, b); const r = this.matchAt(a) + this.matchAt(b); this.swapCells(a, b); return r;
  }
  allMoves() {
    const out = []; for (let i = 0; i < this.N; i++) for (const j of [i + 1, i + this.W]) if (j < this.N) { const v = this.legal(i, j); if (v) out.push({ a: i, b: j, v }); } return out;
  }
  anyMove() { for (let i = 0; i < this.N; i++) for (const j of [i + 1, i + this.W]) if (j < this.N && this.legal(i, j)) return true; return false; }
  won() { return this.goals.every(g => g.left <= 0); }
  progress() { let a = 0, b = 0; for (const g of this.goals) { a += g.n - g.left; b += g.n; } return b ? a / b : 1; }
  goalHit(type, c) { for (const g of this.goals) if (g.t === type && (type !== 'c' || g.c === c) && g.left > 0) { g.left--; return true; } return false; }

  // Player move. Returns null when illegal, otherwise the list of phases to animate.
  move(a, b) {
    if (this.moves <= 0 || !this.legal(a, b)) return null;
    this.moves--; this.swapCells(a, b);
    const p = this.cells[a], q = this.cells[b], phases = [];
    if (p.s === GOLD || q.s === GOLD || (p.s && q.s)) phases.push(this.combo(a, b)); else phases.push(this.clearRuns([b, a]));
    phases.push(this.settle());
    this.cascade(phases); return phases;
  }
  cascade(phases) {
    for (let g = 0; g < 60; g++) { const r = this.clearRuns([]); if (!r) break; phases.push(r, this.settle()); }
    if (!this.won() && !this.anyMove()) phases.push(this.shuffle());
  }
  clearRuns(prefer) {
    const rs = this.runs(); if (!rs.length) return null;
    const hit = new Set(), make = [], used = new Set();
    const cross = new Map(); rs.forEach((r, k) => r.cells.forEach(i => { if (!cross.has(i)) cross.set(i, []); cross.get(i).push(k); }));
    const spot = r => r.cells.find(i => prefer.includes(i)) ?? r.cells[r.cells.length >> 1];
    rs.forEach((r, k) => { if (r.cells.length >= 5) { make.push([spot(r), r.c, GOLD]); used.add(k); } });
    for (const [i, ks] of cross) if (ks.length > 1 && !ks.some(k => used.has(k))) { make.push([i, rs[ks[0]].c, BOMB]); ks.forEach(k => used.add(k)); }
    rs.forEach((r, k) => { if (r.cells.length === 4 && !used.has(k)) make.push([spot(r), r.c, r.horiz ? COL : ROW]); });
    rs.forEach(r => r.cells.forEach(i => hit.add(i)));
    return this.blast(hit, make, true);
  }
  line(set, i, horiz) { const { W, H } = this, x = i % W, y = (i - x) / W; if (horiz) for (let k = 0; k < W; k++) set.add(y * W + k); else for (let k = 0; k < H; k++) set.add(k * W + x); }
  area(set, i, r) { const { W, H } = this, x = i % W, y = (i - x) / W; for (let yy = Math.max(0, y - r); yy <= Math.min(H - 1, y + r); yy++) for (let xx = Math.max(0, x - r); xx <= Math.min(W - 1, x + r); xx++) set.add(yy * W + xx); }
  combo(a, b) {
    const p = this.cells[a], q = this.cells[b], hit = new Set([a, b]), fx = [];
    const spent = new Set([p.id, q.id]);
    if (p.s === GOLD && q.s === GOLD) { for (let i = 0; i < this.N; i++) hit.add(i); fx.push({ k: 'gold', i: b, all: true }); }
    else if (p.s === GOLD || q.s === GOLD) {
      const o = p.s === GOLD ? q : p; const targets = [];
      for (let i = 0; i < this.N; i++) if (this.cells[i] && this.col(i) === o.c) targets.push(i);
      if (o.s) { spent.delete(o.id); targets.forEach(i => { const z = this.cells[i]; if (!z.s) z.s = o.s === BOMB ? BOMB : (this.rand() < 0.5 ? ROW : COL); }); }
      targets.forEach(i => hit.add(i)); fx.push({ k: 'gold', i: b, targets });
    } else if (p.s === BOMB && q.s === BOMB) { this.area(hit, b, 2); fx.push({ k: 'bomb', i: b, r: 2 }); }
    else if (p.s === BOMB || q.s === BOMB) {
      const { W, H } = this, x = b % W, y = (b - x) / W;
      for (let d = -1; d <= 1; d++) { if (y + d >= 0 && y + d < H) { const i = (y + d) * W + x; this.line(hit, i, true); fx.push({ k: 'row', i, c: p.c }); } if (x + d >= 0 && x + d < W) { const i = y * W + x + d; this.line(hit, i, false); fx.push({ k: 'col', i, c: q.c }); } }
    } else { this.line(hit, b, true); this.line(hit, b, false); fx.push({ k: 'row', i: b, c: p.c }, { k: 'col', i: b, c: q.c }); }
    return this.blast(hit, [], false, fx, spent);
  }
  // remove everything in `hit`, chaining specials; matched=true also breaks crates next to the matched pieces
  blast(hit, make, matched, fx = [], spent = new Set()) {
    const ph = { type: 'clear', gone: [], crates: [], ice: [], fx, made: [], collected: [] };
    const queue = [...hit], seen = new Set(hit), direct = new Set(hit);
    const add = set => { for (const i of set) if (!seen.has(i)) { seen.add(i); queue.push(i); } };
    const boom = new Set(matched ? [] : hit); // cells reached by explosions (damage crates directly)
    while (queue.length) {
      const i = queue.shift(), p = this.cells[i]; if (!p || !p.s || spent.has(p.id)) continue; spent.add(p.id);
      const s = new Set();
      if (p.s === ROW) { this.line(s, i, true); fx.push({ k: 'row', i, c: p.c }); }
      else if (p.s === COL) { this.line(s, i, false); fx.push({ k: 'col', i, c: p.c }); }
      else if (p.s === BOMB) { this.area(s, i, 1); fx.push({ k: 'bomb', i, r: 1 }); }
      else { const c = this.rc(), targets = []; for (let j = 0; j < this.N; j++) if (this.col(j) === c) { s.add(j); targets.push(j); } fx.push({ k: 'gold', i, targets }); }
      s.forEach(j => boom.add(j)); add(s);
    }
    const dmg = new Set();
    for (const i of seen) {
      if (this.hole[i]) continue;
      if (this.crate[i]) { if (boom.has(i)) dmg.add(i); continue; }
      const p = this.cells[i]; if (!p) continue;
      if (this.ice[i]) { this.ice[i]--; const last = !this.ice[i]; if (last && this.goalHit('ice')) ph.collected.push({ i, t: 'ice' }); ph.ice.push(i); }
      if (p.s !== GOLD && this.goalHit('c', p.c)) ph.collected.push({ i, t: 'c', c: p.c });
      ph.gone.push({ i, p }); this.cells[i] = null;
      if (matched && direct.has(i)) for (const j of [i - this.W, i + this.W, i % this.W ? i - 1 : -1, i % this.W < this.W - 1 ? i + 1 : -1]) if (j >= 0 && j < this.N && this.crate[j]) dmg.add(j);
    }
    for (const i of dmg) { this.crate[i]--; ph.crates.push({ i, left: this.crate[i] }); if (!this.crate[i] && this.goalHit('crate')) ph.collected.push({ i, t: 'crate' }); }
    for (const [i, c, s] of make) { const z = this.piece(c, s); this.cells[i] = z; ph.made.push({ i, p: z }); }
    return ph;
  }
  // gravity with diagonal slides. Each moved piece gets a list of cells it visits, one per tick.
  settle() {
    const { W, H } = this, tr = new Map(); let tick = 0;
    const blocked = i => this.hole[i] || this.crate[i] > 0;
    const go = (from, to, moved) => { const p = this.cells[from]; this.cells[from] = null; this.cells[to] = p; moved.add(p.id); if (!tr.has(p.id)) tr.set(p.id, { p, path: [[tick, from]] }); const t = tr.get(p.id); if (t.path[t.path.length - 1][0] !== tick) t.path.push([tick, from]); t.path.push([tick + 1, to]); };
    for (; tick < 200; tick++) {
      const moved = new Set(); let any = false;
      for (let y = H - 1; y >= 0; y--) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (this.cells[i] || blocked(i)) continue;
        let k = y - 1; while (k >= 0 && !this.cells[k * W + x] && !blocked(k * W + x)) k--;
        if (k < 0) { // open to the sky
          if (y > 0) continue; // the piece spawned above will reach it
          const p = this.piece(this.rc()); this.cells[i] = p; moved.add(p.id); tr.set(p.id, { p, path: [[tick, i - W], [tick + 1, i]] }); any = true; continue;
        }
        const up = k * W + x;
        if (!blocked(up)) { if (k === y - 1 && !moved.has(this.cells[up].id)) { go(up, i, moved); any = true; } continue; }
        if (y - 1 >= 0 && k === y - 1) for (const dx of (tick & 1 ? [1, -1] : [-1, 1])) { // slide around a crate / gap
          const nx = x + dx, j = (y - 1) * W + nx; if (nx < 0 || nx >= W) continue;
          const p = this.cells[j]; if (p && !moved.has(p.id)) { go(j, i, moved); any = true; break; }
        }
      }
      if (!any) break;
    }
    return { type: 'fall', ticks: tick, moves: [...tr.values()] };
  }
  shuffle() {
    const idx = []; for (let i = 0; i < this.N; i++) if (this.cells[i]) idx.push(i);
    for (let g = 0; g < 200; g++) {
      const ps = idx.map(i => this.cells[i]);
      for (let i = ps.length - 1; i > 0; i--) { const j = Math.floor(this.rand() * (i + 1)); [ps[i], ps[j]] = [ps[j], ps[i]]; }
      idx.forEach((i, k) => { this.cells[i] = ps[k]; });
      if (!this.runs().length && this.anyMove()) return { type: 'shuffle' };
    }
    idx.forEach(i => { this.cells[i] = null; }); const keep = this.cells; // extremely unlikely: deal a new board
    do { this.fill(); } while (!this.anyMove()); return { type: 'shuffle' };
  }
  // leftover moves become express trains
  finale(max = 5) {
    const n = Math.min(max, this.moves), pool = []; for (let i = 0; i < this.N; i++) if (this.cells[i] && !this.cells[i].s) pool.push(i);
    const made = []; for (let k = 0; k < n && pool.length; k++) { const i = pool.splice(Math.floor(this.rand() * pool.length), 1)[0]; this.cells[i].s = this.rand() < 0.5 ? ROW : COL; made.push(i); }
    if (!made.length) return []; const phases = [{ type: 'convert', made }, this.blast(new Set(made), [], false), this.settle()];
    for (let g = 0; g < 30; g++) { const r = this.clearRuns([]); if (!r) break; phases.push(r, this.settle()); }
    return phases;
  }
  // value of a move for hints and for the test player
  score(m) {
    const want = new Set(this.goals.filter(g => g.t === 'c' && g.left > 0).map(g => g.c));
    let v = m.v; const { a, b } = m;
    this.swapCells(a, b);
    const cr = this.goals.some(g => g.t === 'crate' && g.left > 0), ic = this.goals.some(g => g.t === 'ice' && g.left > 0);
    for (const r of this.runs()) { if (want.has(r.c)) v += r.cells.length * 2; for (const i of r.cells) { if (ic && this.ice[i]) v += 6; if (cr) for (const j of [i - 1, i + 1, i - this.W, i + this.W]) if (j >= 0 && j < this.N && this.crate[j]) v += 6; } }
    this.swapCells(a, b); return v;
  }
}
export function stars(m) { const f = m.moves / m.lv.moves; return f >= 0.25 ? 3 : f >= 0.1 ? 2 : 1; }
