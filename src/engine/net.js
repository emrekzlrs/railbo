// Track network layout for a level: rows, stations, switches (links), routes.
import { fillet, Path, TAN30, TAN60 } from './geom.js';

export const W = 540, BT = 140, BB = 786;
export const MOUTH_X = 64, START_X = MOUTH_X - 174; // tunnel mouth moved in so the tunnel is fully on screen
export const R1 = 62, R2 = 50;
export const LL = 64, LC = 42, GAP = 1.5, LEN = LL + GAP + LC; // train geometry (logical px)
export const COLORS = ['red', 'blue', 'green', 'yellow', 'purple', 'orange'];
export const COLOR_HEX = { red: '#e0392b', blue: '#2f6fd6', green: '#2ea14a', yellow: '#f2b51f', purple: '#8e44ad', orange: '#f07f16' };

export function layout(R) {
  const rowH = Math.min(185, (BB - BT) / R); // few rows -> spread over the board
  const top = BT + ((BB - BT) - rowH * R) / 2;
  const ys = []; for (let r = 0; r < R; r++) ys.push(top + rowH * (r + 1) - 14);
  const SW = Math.min(150, rowH * 0.92 * 1.22);
  const SX0 = W - SW;
  return { R, rowH, ys, SW, SX0, stopX: SX0 + SW * 0.52, endX: SX0 + SW * 0.66 };
}

export class Net {
  constructor(lv) {
    this.lv = lv;
    const L = this.L = layout(lv.R);
    this.ys = L.ys;
    // switches from links
    this.sw = lv.links.map((k, id) => {
      const y0 = L.ys[k.from], y1 = L.ys[k.to];
      const dx = Math.abs(y1 - y0) / TAN60;
      const xd = k.x - R1 * TAN30, xm = k.x + dx + R2 * TAN30;
      const up = k.to < k.from;
      return { id, from: k.from, to: k.to, x0: k.x, dx, xd, xm, y0, y1,
        lx: xd + 16, ly: y0 + (up ? 27 : -27) };
    });
    this.byRow = [];
    for (let r = 0; r < lv.R; r++) this.byRow.push(this.sw.filter(s => s.from === r).sort((a, b) => a.xd - b.xd));
    this.stationRow = {}; lv.stations.forEach(s => { this.stationRow[s.color] = s.row; });
    this.rowColor = {}; lv.stations.forEach(s => { this.rowColor[s.row] = s.color; });
    this._pathCache = new Map();
  }
  // next switch on row r strictly after x
  nextSwitch(r, x) { for (const s of this.byRow[r]) if (s.xd > x + 0.5) return s; return null; }
  // Build path for entry row and list of taken switch ids (in order)
  path(entry, taken) {
    const key = entry + ':' + taken.join(',');
    let p = this._pathCache.get(key); if (p) return p;
    const verts = [[START_X, this.ys[entry]]], radii = [];
    let row = entry;
    for (const id of taken) {
      const s = this.sw[id];
      verts.push([s.x0, s.y0], [s.x0 + s.dx, s.y1]); radii.push(R1, R2); row = s.to;
    }
    verts.push([this.L.endX, this.ys[row]]);
    p = new Path(fillet(verts, radii));
    p.endRow = row; p.taken = taken;
    p.sStop = p.sAtX(this.L.stopX);
    this._pathCache.set(key, p);
    return p;
  }
  // enumerate all routes from entry: list of {taken:[ids], row}
  routes(entry) {
    const out = [];
    const rec = (row, x, taken) => {
      const s = this.nextSwitch(row, x);
      if (!s) { out.push({ taken: taken.slice(), row }); return; }
      rec(row, s.xd, taken); // straight past this switch
      taken.push(s.id); rec(s.to, s.xm, taken); taken.pop();
    };
    rec(entry, START_X, []);
    return out;
  }
  // Switch decisions encountered along a route: [{id, state}] state 1=diverge 0=straight
  decisions(entry, taken) {
    const out = []; let row = entry, x = START_X, i = 0;
    for (;;) {
      const s = this.nextSwitch(row, x); if (!s) break;
      if (taken[i] === s.id) { out.push({ id: s.id, state: 1 }); row = s.to; x = s.xm; i++; }
      else { out.push({ id: s.id, state: 0 }); x = s.xd; }
    }
    return out;
  }
}
