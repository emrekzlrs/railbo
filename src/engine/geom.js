// Geometry helpers: polyline with circular fillets, arc-length paths.
export const TAN30 = Math.tan(Math.PI / 6);
export const TAN60 = Math.tan(Math.PI / 3);

export function fillet(verts, radii, step = 2) {
  const pts = [[verts[0][0], verts[0][1]]];
  const push = (x, y) => pts.push([x, y]);
  for (let i = 1; i < verts.length - 1; i++) {
    const a = verts[i - 1], b = verts[i], c = verts[i + 1];
    let d1 = [b[0] - a[0], b[1] - a[1]], d2 = [c[0] - b[0], c[1] - b[1]];
    const l1 = Math.hypot(...d1), l2 = Math.hypot(...d2);
    d1 = [d1[0] / l1, d1[1] / l1]; d2 = [d2[0] / l2, d2[1] / l2];
    const dot = Math.max(-1, Math.min(1, d1[0] * d2[0] + d1[1] * d2[1]));
    const phi = Math.acos(dot);
    const last = pts[pts.length - 1];
    if (phi < 1e-6) { // straight
      const n = Math.max(2, Math.ceil(Math.hypot(b[0] - last[0], b[1] - last[1]) / step));
      for (let k = 1; k <= n; k++) push(last[0] + (b[0] - last[0]) * k / n, last[1] + (b[1] - last[1]) * k / n);
      continue;
    }
    const R = radii[i - 1], tl = R * Math.tan(phi / 2);
    const tin = [b[0] - d1[0] * tl, b[1] - d1[1] * tl], tout = [b[0] + d2[0] * tl, b[1] + d2[1] * tl];
    const cross = d1[0] * d2[1] - d1[1] * d2[0];
    const nrm = cross > 0 ? [-d1[1], d1[0]] : [d1[1], -d1[0]];
    const cen = [tin[0] + nrm[0] * R, tin[1] + nrm[1] * R];
    const a0 = Math.atan2(tin[1] - cen[1], tin[0] - cen[0]);
    const a1 = Math.atan2(tout[1] - cen[1], tout[0] - cen[0]);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const n = Math.max(2, Math.ceil(Math.hypot(tin[0] - last[0], tin[1] - last[1]) / step));
    for (let k = 1; k <= n; k++) push(last[0] + (tin[0] - last[0]) * k / n, last[1] + (tin[1] - last[1]) * k / n);
    const na = Math.max(4, Math.ceil(Math.abs(da) * R / step));
    for (let k = 1; k <= na; k++) { const an = a0 + da * k / na; push(cen[0] + R * Math.cos(an), cen[1] + R * Math.sin(an)); }
  }
  const last = pts[pts.length - 1], end = verts[verts.length - 1];
  const n = Math.max(2, Math.ceil(Math.hypot(end[0] - last[0], end[1] - last[1]) / step));
  for (let k = 1; k <= n; k++) push(last[0] + (end[0] - last[0]) * k / n, last[1] + (end[1] - last[1]) * k / n);
  return pts;
}

export class Path {
  constructor(pts) {
    this.p = pts; const d = new Float64Array(pts.length);
    for (let i = 1; i < pts.length; i++) d[i] = d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    this.d = d; this.L = d[d.length - 1];
  }
  idx(s) { // binary search
    const d = this.d; let lo = 1, hi = d.length - 1;
    if (s <= 0) return 1; if (s >= this.L) return d.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (d[m] < s) lo = m + 1; else hi = m; }
    return lo;
  }
  at(s) {
    if (s < 0) { // extrapolate backwards along first segment
      const a = this.p[0], b = this.p[1], l = this.d[1] || 1;
      return [a[0] + (a[0] - b[0]) * (-s) / l, a[1] + (a[1] - b[1]) * (-s) / l];
    }
    const i = this.idx(s), d = this.d, p = this.p;
    const t = (Math.min(s, this.L) - d[i - 1]) / Math.max(d[i] - d[i - 1], 1e-9);
    return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t];
  }
  // first s where x >= X (paths are monotonic in x)
  sAtX(X) {
    const p = this.p;
    if (X <= p[0][0]) return X - p[0][0];
    for (let i = 1; i < p.length; i++) if (p[i][0] >= X) {
      const t = (X - p[i - 1][0]) / Math.max(p[i][0] - p[i - 1][0], 1e-9);
      return this.d[i - 1] + (this.d[i] - this.d[i - 1]) * t;
    }
    return this.L;
  }
}

// Deterministic PRNG
export function rng(seed) {
  let a = seed >>> 0 || 1;
  return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
