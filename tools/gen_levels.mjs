// Generates and validates the 300 Railbo levels -> src/data/levels.json
import { writeFileSync } from 'fs';
import { rng } from '../src/engine/geom.js';
import { Net, layout, COLORS, LEN, MOUTH_X } from '../src/engine/net.js';
import { solve, verify } from '../src/engine/solver.js';

const TAN60 = Math.tan(Math.PI / 3), TAN30 = Math.tan(Math.PI / 6);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const WORLD_WEATHER = [
  (r, k) => (k > 35 && r() < 0.3 ? 'rain' : null),
  (r) => (r() < 0.55 ? 'rain' : null),
  (r) => (r() < 0.5 ? 'fog' : null),
  (r) => (r() < 0.6 ? 'snow' : null),
  (r) => (r() < 0.25 ? 'rain' : null),
  (r) => (r() < 0.35 ? 'fog' : 'night'),
];

function params(n) {
  const w = Math.floor((n - 1) / 50), k = (n - 1) % 50 + 1, boss = n % 10 === 0;
  let d;
  if (n <= 15) d = (n - 1) / 14 * 0.14;
  else d = clamp(0.12 + (n - 16) / 284 * 0.8 + 0.06 * Math.sin(n * 1.3) + ((k - 1) % 10) / 9 * 0.1 - 0.05 + (boss ? 0.1 : 0), 0, 1);
  return { w, k, boss, d };
}

const SPEEDUP = 1.35; // trains ~35% faster than v1

function design(n, r) {
  const { w, k, boss, d } = params(n);
  let R, E, Lk, N, V, gapMean, minWin, slack;
  if (n <= 15) {
    const tut = [[2,1,1,3],[2,1,1,4],[3,1,2,4],[3,1,2,5],[3,1,2,5],[3,1,3,6],[3,2,2,5],[3,2,3,6],[3,2,3,6],[3,2,3,7],[3,1,3,7],[4,1,4,7],[4,2,3,7],[4,2,4,8],[4,2,4,8]][n - 1];
    [R, E, Lk, N] = tut; V = (56 + n * 0.6) * SPEEDUP; gapMean = 5.6 - n * 0.08; minWin = 1.4; slack = 4;
  } else {
    R = 3 + (d > 0.22 ? 1 : 0) + (d > 0.62 ? 1 : 0);
    E = Math.min(R - 1, 1 + (d > 0.12 ? 1 : 0) + (d > 0.5 ? 1 : 0));
    Lk = Math.round(R - 1 + d * R * 1.3 + r());
    N = Math.round(7 + d * 12 + (boss ? 4 : 0) + r() * 2);
    V = (62 + d * 38 + (boss ? 4 : 0)) * SPEEDUP;
    gapMean = clamp(4.3 - d * 2.5, 1.7, 5);
    minWin = clamp(1.25 - d * 0.7, 0.55, 1.3);
    slack = Math.max(1, Math.round(3 - d * 2.2));
  }
  let weather = n <= 15 ? null : WORLD_WEATHER[w](r, k);
  if (w === 5 && !weather) weather = 'night';
  const cows = (w === 3 && r() < 0.5) || (w === 5 && r() < 0.25) || (w === 0 && k > 40 && r() < 0.3) ? (d > 0.6 ? 2 : 1) : 0;
  const crossing = (w === 4 && r() < 0.5) || (w === 5 && r() < 0.25);
  return { w, k, boss, d, R, E, Lk, N, V, gapMean, minWin, slack, weather, cows, crossing };
}

function buildNet(P, r) {
  const L = layout(P.R);
  const ys = L.ys;
  for (let attempt = 0; attempt < 400; attempt++) {
    const entries = [];
    const rows = [...Array(P.R).keys()];
    // shuffle rows for entries
    for (let i = rows.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [rows[i], rows[j]] = [rows[j], rows[i]]; }
    for (let i = 0; i < P.E; i++) entries.push(rows[i]);
    if (P.E === 1 && P.R >= 4) entries[0] = 1 + Math.floor(r() * (P.R - 2));
    entries.sort((a, b) => a - b);
    const links = [];
    let tries = 0;
    const tmpNet = () => new Net({ R: P.R, entries, links, stations: [...Array(P.R).keys()].map(row => ({ row, color: COLORS[row] })) });
    const reachable = () => { const nt = tmpNet(); const s = new Set(); entries.forEach(e => nt.routes(e).forEach(x => s.add(x.row))); return s; };
    const onRow = () => { const nt = tmpNet(); const s = new Set(); entries.forEach(e => { s.add(e); nt.routes(e).forEach(x => x.taken.forEach(id => s.add(nt.sw[id].to))); }); return s; };
    const maxL = P.Lk + 3;
    while (tries++ < 400 && links.length < maxL) {
      const reach = reachable();
      if (links.length >= P.Lk && reach.size === P.R) break;
      const used = [...onRow()];
      const from = r() < 0.8 ? used[Math.floor(r() * used.length)] : Math.floor(r() * P.R);
      const span = (P.R >= 4 && r() < (P.E === 1 ? 0.5 : 0.33)) ? 2 : 1;
      let dir = r() < 0.5 ? -1 : 1;
      // prefer direction towards unreachable rows
      const missing = [...Array(P.R).keys()].filter(x => !reach.has(x));
      if (missing.length && r() < 0.7) dir = missing[0] > from ? 1 : -1;
      const to = from + dir * span;
      if (to < 0 || to >= P.R) continue;
      const dx = Math.abs(ys[to] - ys[from]) / TAN60;
      // switches on tunnel rows sit far enough from the mouth to leave thinking time (>=0.7 s after exit)
      const xmin = entries.includes(from) ? Math.max(118, Math.round(MOUTH_X + 36 + 0.7 * P.V)) : 118, xmax = L.SX0 - dx - 34;
      if (xmax < xmin) continue;
      const x = Math.round(xmin + r() * (xmax - xmin));
      const cand = { from, to, x };
      if (!fits(cand, links, ys, L)) continue;
      links.push(cand);
    }
    if (links.length < Math.min(P.Lk, 2)) continue;
    const lv = { R: P.R, entries, links, stations: [] };
    // stations colors
    const cols = COLORS.slice(0, Math.max(P.R, 2));
    for (let i = cols.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cols[i], cols[j]] = [cols[j], cols[i]]; }
    lv.stations = [...Array(P.R).keys()].map(row => ({ row, color: cols[row] }));
    const net = new Net(lv);
    const reach = entries.map(e => new Set(net.routes(e).map(x => x.row)));
    const all = new Set(); reach.forEach(s => s.forEach(x => all.add(x)));
    if (all.size < P.R) continue;
    if (P.R >= 3 && reach.some(s => s.size < 2)) continue;
    lv._reach = reach.map(s => [...s]);
    return lv;
  }
  return null;
}

function fits(c, links, ys, L) {
  const dx = Math.abs(ys[c.to] - ys[c.from]) / TAN60;
  const xd = c.x - 62 * TAN30, xm = c.x + dx + 50 * TAN30;
  const lx = xd + 16, ly = ys[c.from] + (c.to < c.from ? 27 : -27);
  for (const o of links) {
    const odx = Math.abs(ys[o.to] - ys[o.from]) / TAN60;
    const oxd = o.x - 62 * TAN30, oxm = o.x + odx + 50 * TAN30;
    const olx = oxd + 16, oly = ys[o.from] + (o.to < o.from ? 27 : -27);
    if (Math.hypot(lx - olx, ly - oly) < 48) return false;
    if (o.from === c.from && Math.abs(o.x - c.x) < 60) return false;
    if (o.from === c.from && o.to === c.to) return false;
    // merge region on target row must be clear of switches on that row
    if (o.from === c.to && oxd > c.x + dx - 50 && oxd < xm + 34) return false;
    if (c.from === o.to && xd > o.x + odx - 50 && xd < oxm + 34) return false;
    if (o.to === c.to && Math.abs((o.x + odx) - (c.x + dx)) < 70) return false;
    // reverse link exactly overlapping (same rows, same x) -> ugly
    if (o.from === c.to && o.to === c.from && Math.abs(o.x - c.x) < 30) return false;
  }
  return true;
}

function schedule(P, lv, r) {
  const trains = [];
  let t = 1.4;
  const lastByEntry = {};
  const minSame = (LEN + 45) / P.V;
  const colorsNeeded = new Set(lv.stations.map(s => s.color));
  for (let i = 0; i < P.N; i++) {
    let ei = Math.floor(r() * lv.entries.length);
    const e = lv.entries[ei];
    const reach = lv._reach[ei];
    let row;
    const need = [...colorsNeeded].map(c => lv.stations.find(s => s.color === c).row).filter(x => reach.includes(x));
    if (need.length && r() < 0.6) row = need[Math.floor(r() * need.length)];
    else row = reach[Math.floor(r() * reach.length)];
    const color = lv.stations.find(s => s.row === row).color;
    colorsNeeded.delete(color);
    if (i > 0) {
      const simult = P.d > 0.3 && lv.entries.length > 1 && r() < 0.28;
      t += simult ? 0 : P.gapMean * (0.65 + r() * 0.7);
    }
    let tt = t;
    if (lastByEntry[e] !== undefined && tt - lastByEntry[e] < minSame) tt = lastByEntry[e] + minSame;
    lastByEntry[e] = tt; t = Math.max(t, tt - (P.gapMean * 0.3));
    trains.push({ t: +tt.toFixed(2), entry: e, color });
  }
  trains.sort((a, b) => a.t - b.t);
  return trains;
}

function clearAt(track, x, y, t0, t1, rad) {
  for (const f of track) { if (f.t < t0 || f.t > t1) continue;
    for (const pts of f.pts) for (const p of pts) if (Math.abs(p[0] - x) < rad && Math.abs(p[1] - y) < 22) return false; }
  return true;
}
function firstPass(track, x, y, t0) { for (const f of track) { if (f.t < t0) continue; for (const pts of f.pts) for (const p of pts) if (Math.abs(p[0] - x) < 20 && Math.abs(p[1] - y) < 12) return f.t; } return null; }
const CS={zone:0,clear:0,matter:0};
function addExtras(P, lv, r, sol, track) {
  const net = new Net(lv);
  const inLinkZone = (row, x, m) => net.sw.some(s => {
    if (s.from === row && x > s.xd - m && x < s.xd + 15 + m) return true;
    if (s.to === row && x > s.x0 + s.dx - 15 - m && x < s.xm + m) return true;
    if (Math.min(s.from, s.to) < row && Math.max(s.from, s.to) > row) { const xc = s.x0 + s.dx * Math.abs(net.ys[row] - s.y0) / Math.abs(s.y1 - s.y0); if (Math.abs(x - xc) < m + 10) return true; }
    return false; });
  if (P.cows) {
    lv.cows = [];
    const lastT = lv.trains[lv.trains.length - 1].t;
    for (let c = 0, tries = 0; c < P.cows && tries < 300; tries++) {
      const row = Math.floor(r() * P.R), x = Math.round(150 + r() * (net.L.SX0 - 200)), y = net.ys[row];
      if (inLinkZone(row, x, 30)) { CS.zone++; continue; }
      const t = +(4 + r() * Math.max(1, lastT - 2)).toFixed(2);
      if (!clearAt(track, x, y, t - 0.5, t + 3.6, 40)) { CS.clear++; continue; }
      const fp = firstPass(track, x, y, t); if (fp === null || fp - t > 9) { CS.matter++; continue; }
      if (lv.cows.some(o => Math.abs(o.t - t) < 4)) continue;
      lv.cows.push({ t, row, x }); c++;
    }
    if (process.env.V && !lv.cows.length) console.log('nocow', n_cur, P.cows);
    if (!lv.cows.length) delete lv.cows;
  }
  if (P.crossing) {
    for (let tries = 0; tries < 200; tries++) {
      const row = Math.floor(r() * P.R), x = Math.round(160 + r() * (net.L.SX0 - 230));
      if (inLinkZone(row, x, 45)) continue;
      if (firstPass(track, x, net.ys[row], 0) === null) continue; // trains must use it
      const cars = []; let t = 0.5 + r() * 2;
      const endT = lv.trains[lv.trains.length - 1].t + 12;
      while (t < endT) { cars.push(+t.toFixed(2)); t += 2.4 + r() * 3.6; }
      lv.crossing = { row, x, cars }; break;
    }
  }
  // hurry tips
  lv.tips = [];
  const nt = 1 + Math.floor(r() * 3);
  for (let i = 0; i < nt; i++) {
    const tr = lv.trains[Math.floor(r() * lv.trains.length)];
    lv.tips.push({ t: +Math.max(0.5, tr.t - 2).toFixed(2), color: tr.color, dur: 14, coins: 15 });
  }
  if (P.weather === 'snow') {
    const used = new Set(); for (const p of sol.plan) used.add(p.id);
    const ids = [...used]; lv.frozen = ids.filter(() => r() < 0.5).slice(0, 2);
    if (!lv.frozen.length && ids.length) lv.frozen = [ids[0]];
  }
}

const levels = []; const STAT={net:0,solve:0,taps:0,verify:0};
const t0 = Date.now();
const NMAX = +(process.env.NMAX || 300); let n_cur = 0;
for (let n = 1; n <= NMAX; n++) { n_cur = n;
  let lvOut = null, tries = 0;
  for (let seed = n * 7919; !lvOut && tries < 400; seed++, tries++) {
    const r = rng(seed);
    const P = design(n, r);
    const lv = buildNet(P, r); if (!lv) { STAT.net++; continue; }
    lv.V = +P.V.toFixed(1); lv.weather = P.weather;
    lv.peek = n >= 25 && r() < 0.2 ? 1 : 0; // some hard levels still show 1 upcoming train
    lv.init = lv.links.map(() => (r() < 0.5 ? 1 : 0));
    lv.trains = schedule(P, lv, r);
    // incremental: add trains one by one, delaying a train until the prefix is solvable
    const all = lv.trains; lv.trains = [];
    let ok = true, shift = 0;
    for (let q = 0; q < all.length && ok; q++) {
      const tr = { ...all[q], t: +(all[q].t + shift).toFixed(2) };
      let added = false;
      for (let k = 0; k < 14; k++) {
        lv.trains.push(tr);
        if (solve(lv, { minWin: P.minWin, maxNodes: 4000 })) { added = true; break; }
        lv.trains.pop(); tr.t = +(tr.t + 0.6).toFixed(2); shift += 0.6;
      }
      if (!added) ok = false;
    }
    let sol = ok ? solve(lv, { minWin: P.minWin }) : null;
    if (!sol) { STAT.solve++; continue; }
    // must actually require switching
    const needTaps = Math.max(1, Math.floor(lv.trains.length / (n <= 15 ? 3 : 2.6)));
    if (sol.taps < needTaps) { STAT.taps++; continue; }
    const track = [];
    lv.taps = sol.taps + P.slack;
    const base = verify(lv, sol, track);
    if (!(base.done && base.win && base.wrong === 0 && !base.crashed)) { STAT.verify++; continue; }
    addExtras(P, lv, r, sol, track);
    if (lv.frozen && lv.frozen.length) { sol = solve(lv, { minWin: P.minWin }); if (!sol) continue; }
    lv.taps = sol.taps + P.slack;
    let sim = verify(lv, sol);
    if (!(sim.done && sim.win && sim.wrong === 0 && !sim.crashed) && (lv.cows || lv.crossing)) {
      STAT.extra = (STAT.extra || 0) + 1; if (process.env.V) console.log('extras fail', n, sim.crashed && sim.crashed.kind);
      continue;
    }
    if (!(sim.done && sim.win && sim.wrong === 0 && !sim.crashed)) { STAT.verify++; if (process.env.V) console.log('verify fail', n, sim.crashed, sim.wrong, sim.done); continue; }
    delete lv._reach;
    lvOut = { n, world: P.w, boss: P.boss, ...lv, minTaps: sol.taps, d: +P.d.toFixed(3), dur: +sim.t.toFixed(1) };
  }
  if (!lvOut) { console.error('FAILED level', n, STAT); process.exit(1); }
  levels.push(lvOut);
  if (n % 25 === 0 || process.env.V) console.log(n, 'ok', ((Date.now() - t0) / 1000).toFixed(1) + 's', `R${lvOut.R} E${lvOut.entries.length} L${lvOut.links.length} N${lvOut.trains.length} taps${lvOut.minTaps}/${lvOut.taps} ${lvOut.weather || '-'} dur${lvOut.dur}`);
}
writeFileSync(new URL('../src/data/levels.json', import.meta.url), JSON.stringify(levels));
console.log('done', levels.length, CS);
