// Designs the match-3 stages (levels 1, 4, 7, ...) and sets the move limit by playing each one many times.
import { writeFileSync } from 'fs';
import { rng } from '../src/engine/geom.js';
import { Match } from '../src/match/board.js';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), out = {};
const HOLES = [ // shapes on an 8x8 board
  () => [], () => [0, 7, 56, 63], () => [0, 1, 8, 6, 7, 15, 48, 56, 57, 55, 62, 63], () => [27, 28, 35, 36], () => [24, 32, 31, 39], () => [3, 4, 59, 60]];
function design(n, r, sc = 1) {
  const k = (n - 1) / 3, d = clamp((n - 1) / 297, 0, 1), W = 8, H = 8;
  const colors = n <= 4 ? 4 : n <= 100 ? 5 : (k % 4 === 3 ? 6 : 5);
  const shape = n <= 7 ? 0 : Math.floor(r() * HOLES.length), holes = HOLES[shape]();
  const free = [...Array(64).keys()].filter(i => !holes.includes(i));
  const goals = [], crates = [], ice = [];
  const open = (i, set) => [i - 8, i + 8, i % 8 ? i - 1 : -1, i % 8 < 7 ? i + 1 : -1].filter(j => free.includes(j) && !set.has(j)).length >= 3; // easy to reach
  const kind = n === 1 ? 'c' : n <= 7 ? 'c' : ['c', 'crate', 'ice', 'mix'][k % 4];
  const cols = [...Array(colors).keys()].sort(() => r() - .5);
  const nc = n === 1 ? 1 : kind === 'c' ? 2 + (d > .4 ? 1 : 0) : 1;
  const per = n === 1 ? 18 : n === 4 ? 24 : Math.round((12 + d * 14 + r() * 4) * sc);
  for (let i = 0; i < nc; i++) goals.push({ t: 'c', c: n === 1 ? 0 : cols[i], n: per });
  if (kind === 'crate' || kind === 'mix') { // crates: mirrored rows near the bottom
    const cnt = Math.max(2, Math.round((3 + d * 5) * sc)), set = new Set();
    for (let g = 0; g < 400 && set.size < cnt * 2; g++) { const y = 3 + Math.floor(r() * 4), x = Math.floor(r() * 4), i = y * 8 + x, j = y * 8 + 7 - x; if (open(i, set) && open(j, set) && x < 3 && free.includes(i) && free.includes(j)) { set.add(i); set.add(j); } }
    [...set].forEach(i => crates.push([i, d > .35 && r() < .4 ? 2 : 1])); goals.push({ t: 'crate', n: crates.length });
  }
  if (kind === 'ice' || kind === 'mix') {
    const cnt = Math.max(3, Math.round((kind === 'mix' ? 5 + d * 4 : 8 + d * 8) * sc)), set = new Set(), used = new Set(crates.map(c => c[0]));
    for (let g = 0; g < 400 && set.size < cnt * 2; g++) { const y = 1 + Math.floor(r() * 6), x = Math.floor(r() * 4), i = y * 8 + x, j = y * 8 + 7 - x; if (open(i, new Set()) && open(j, new Set()) && free.includes(i) && free.includes(j) && !used.has(i) && !used.has(j)) { set.add(i); set.add(j); } }
    [...set].forEach(i => ice.push([i, 1])); goals.push({ t: 'ice', n: ice.length });
  }
  return { n, W, H, colors, holes, crates, ice, goals, moves: 999 };
}
function play(lv, seed, skill) { // returns moves needed
  const r = rng(seed), m = new Match(lv, r);
  for (let k = 1; k <= 140; k++) {
    const mv = m.allMoves(); if (!mv.length) return 999;
    let pick; if (r() < skill) { let bs = -1; for (const q of mv) { const s = m.score(q) + r() * .5; if (s > bs) { bs = s; pick = q; } } } else pick = mv[Math.floor(r() * mv.length)];
    m.move(pick.a, pick.b);
    if (m.runs().length) throw new Error('unsettled board ' + lv.n);
    for (let i = 0; i < m.N; i++) if (m.cells[i] && (m.hole[i] || m.crate[i])) throw new Error('piece inside block ' + lv.n);
    if (m.won()) return k;
  }
  return 999;
}
for (let n = 1; n <= 300; n += 3) {
  const d = (n - 1) / 297;
  for (let sc = 1; ; sc *= 0.88) { // shrink the job until it fits a 30-move stage
    const lv = design(n, rng(n * 977 + 5), sc), res = [];
    for (let s = 0; s < 80; s++) res.push(play(lv, n * 1000 + s, 0.85)); // an average, not perfect player
    res.sort((a, b) => a - b);
    const q = n <= 7 ? 0.99 : clamp(0.88 - d * 0.25 - (k3(n) ? .08 : 0), .55, .9); // share of average players that pass first try
    lv.moves = Math.max(8, res[Math.min(79, Math.floor(q * 80))] + (n <= 7 ? 5 : 1));
    if (process.env.V && n < 60) console.log(n, sc.toFixed(2), lv.goals.map(g => g.t + g.n).join(), [8, 24, 40, 56, 72, 79].map(i => res[i]).join(' '));
    if (lv.moves > 30) { if (sc > .7 || (sc > .3 && res[46] > 30)) continue; lv.moves = 30; }
    lv.pass = +(res.filter(x => x <= lv.moves).length / 80).toFixed(2); out[n] = lv; break;
  }
}
function k3(n) { return ((n - 1) / 3) % 5 === 4; }
writeFileSync(new URL('../src/data/match.json', import.meta.url), JSON.stringify(out));
const L = Object.values(out); console.log(L.length, 'stages; moves', Math.min(...L.map(x => x.moves)), '-', Math.max(...L.map(x => x.moves)), 'pass', Math.min(...L.map(x => x.pass)), '-', Math.max(...L.map(x => x.pass)));
if (L.some(x => x.pass < .5)) throw new Error('some stage is too hard');
console.log(L.slice(0, 12).map(x => `${x.n}:${x.moves}(${x.pass})`).join(' '), '...', L.slice(-6).map(x => `${x.n}:${x.moves}(${x.pass})`).join(' '));
