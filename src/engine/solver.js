// Level solver: picks a route for every train so that there are no collisions and
// every switch can be thrown in time. Returns the minimal tap plan or null.
import { Sim, DT } from './sim.js';
import { Net, LEN } from './net.js';

const SAMPLE = 2; // record every 2nd step (1/30 s)

// Simulate one train alone along a forced route; returns timeline.
export function timeline(lv, net, tr, taken, V) {
  const sim = new Sim({ ...lv, trains: [{ t: 0, entry: tr.entry, color: tr.color }], cows: [], crossing: null, tips: [] }, { noCollide: true });
  // force decisions: set switch states right before each decision
  const dec = net.decisions(tr.entry, taken);
  const out = { pts: [], t0: tr.t, sw: [], arrive: null, taken };
  let step = 0, k = 0;
  const pending = new Map(); // switch id -> sClear watch
  while (!sim.done && step < 60 * 60) {
    const t = sim.trains[0];
    if (t && k < dec.length && t.next && t.next.id === dec[k].id) sim.swState[dec[k].id] = dec[k].state;
    const before = t ? t.passed.length : 0;
    sim.step(DT); step++;
    const tt = sim.trains[0];
    if (tt) {
      if (tt.passed.length > before) {
        for (let q = before; q < tt.passed.length; q++) {
          const p = tt.passed[q];
          const e = { id: p.id, state: dec[k].state, tHead: tr.t + sim.t, tClear: null, sClear: p.sClear };
          out.sw.push(e); pending.set(e, p.sClear); k++;
        }
      }
      for (const [e, sc] of pending) if (tt.s - LEN >= sc) { e.tClear = tr.t + sim.t; pending.delete(e); }
      if (step % SAMPLE === 0) out.pts.push(sim.points(tt));
      if (tt.arrived && out.arrive === null) out.arrive = tr.t + sim.t;
    } else if (out.arrive !== null) break;
  }
  for (const [e] of pending) e.tClear = out.arrive + 1;
  out.end = tr.t + sim.t;
  out.row = net.path(tr.entry, taken).endRow;
  return out;
}

function collides(A, B) {
  const dt = DT * SAMPLE;
  const s = Math.max(A.t0, B.t0), e = Math.min(A.t0 + A.pts.length * dt, B.t0 + B.pts.length * dt);
  if (e <= s) return false;
  for (let t = s; t < e; t += dt) {
    const ia = Math.floor((t - A.t0) / dt), ib = Math.floor((t - B.t0) / dt);
    const pa = A.pts[ia], pb = B.pts[ib]; if (!pa || !pb) continue;
    for (const p of pa) { if (p[0] < 10) continue; for (const q of pb) { if (q[0] < 10) continue;
      const dx = p[0] - q[0], dy = p[1] - q[1]; if (dx * dx + dy * dy < 15 * 15) return true; } }
  }
  return false;
}

// per-switch feasibility given chosen timelines. returns taps count or -1
function switchPlan(lv, chosen, minWin) {
  const ev = new Map();
  for (const c of chosen) for (const e of c.sw) { if (!ev.has(e.id)) ev.set(e.id, []); ev.get(e.id).push(e); }
  let taps = 0; const plan = [];
  for (const [id, list] of ev) {
    list.sort((a, b) => a.tHead - b.tHead);
    let cur = (lv.init && lv.init[id]) ? 1 : 0, iceCost = (lv.frozen && lv.frozen.includes(id)) ? 1 : 0;
    let freeFrom = 0; // time after which switch may be thrown
    let lastClear = -1e9;
    for (const e of list) {
      if (e.state !== cur) {
        const winStart = Math.max(freeFrom, lastClear), win = e.tHead - winStart;
        if (win < (lastClear < -1e8 ? 0.6 : minWin)) return null;
        taps += 1 + iceCost; iceCost = 0;
        plan.push({ id, at: winStart + Math.min(0.25, win * 0.3), state: e.state });
        cur = e.state;
      }
      lastClear = Math.max(lastClear, e.tHead + 0.05); // a train keeps its route once its nose is on the switch
    }
  }
  return { taps, plan };
}

export function solve(lv, { minWin = 0.8, maxNodes = 20000 } = {}) {
  const net = new Net(lv);
  const V = lv.V;
  const trains = lv.trains.map((t, i) => ({ ...t, i }));
  // candidate routes per train (to the right station)
  const cands = trains.map(tr => {
    const row = net.stationRow[tr.color];
    return net.routes(tr.entry).filter(r => r.row === row).map(r => timeline(lv, net, tr, r.taken, V));
  });
  if (cands.some(c => c.length === 0)) return null;
  // order: by spawn time
  const order = trains.map((t, i) => i).sort((a, b) => trains[a].t - trains[b].t);
  let best = null, nodes = 0;
  const chosen = new Array(trains.length);
  const rec = (k) => {
    if (++nodes > maxNodes) return;
    if (k === order.length) {
      const sp = switchPlan(lv, chosen, minWin);
      if (sp && (!best || sp.taps < best.taps)) best = { taps: sp.taps, plan: sp.plan, routes: chosen.map(c => c.taken) };
      return;
    }
    const i = order[k];
    // try routes sorted by fewest switches diverged
    for (const c of cands[i]) {
      let ok = true;
      for (let q = 0; q < k; q++) { if (collides(c, chosen[order[q]])) { ok = false; break; } }
      if (!ok) continue;
      chosen[i] = c;
      // partial switch check (prune)
      const part = order.slice(0, k + 1).map(j => chosen[j]);
      if (switchPlan(lv, part, minWin)) rec(k + 1);
      chosen[i] = undefined;
      if (best && best.taps === 0) return;
    }
  };
  rec(0);
  if (best) best.nodes = nodes;
  return best;
}

// Play the level with the solver's plan through the real simulation. Returns sim.
export function verify(lv, plan, track) {
  const sim = new Sim(lv);
  const taps = plan.plan.slice().sort((a, b) => a.at - b.at);
  const frozen = new Set(lv.frozen || []);
  let ti = 0;
  const cowTapped = new Set();
  let guard = 0;
  while (!sim.done && guard++ < 60 * 400) {
    while (ti < taps.length && sim.t >= taps[ti].at) {
      const tp = taps[ti];
      if (sim.swState[tp.id] !== tp.state) {
        if (frozen.has(tp.id) && sim.ice[tp.id]) sim.tapSwitch(tp.id);
        sim.tapSwitch(tp.id);
      }
      ti++;
    }
    for (const c of sim.cows) if ((c.state === 'on' || (c.state === 'in' && c.tt > 0.5)) && !cowTapped.has(c.id)) { sim.tapCow(c.id); cowTapped.add(c.id); }
    if (sim.cross) {
      const c = sim.cross, x = c.x;
      // close barrier when a train is about to reach the crossing, open after it passed
      const need = sim.trains.some(tr => { const p = tr.path; if (p.endRow !== c.row && !p.taken.length) {} const hx = p.at(tr.s)[0], hy = p.at(tr.s)[1], tx = p.at(tr.s - 107.5)[0];
        return Math.abs(hy - sim.net.ys[c.row]) < 4 && hx > x - 170 && tx < x + 30; });
      if (need && !c.closed) sim.tapCrossing();
    }
    sim.step();
    if (track && (Math.round(sim.t * 60) % 6 === 0)) track.push({ t: sim.t, pts: sim.trains.map(tr => sim.points(tr)) });
  }
  return sim;
}
