// Keeps the last few seconds of gameplay as a small video for sharing.
// Uses a low-res mirror canvas + two overlapping MediaRecorders (cheap, no lag).
export class Recorder {
  constructor() { this.ok = typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream; this.recs = []; this.frame = 0; }
  mime() {
    for (const m of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m;
    return '';
  }
  start(src) {
    if (!this.ok) return;
    try {
      const w = 360, h = Math.round(360 * src.height / src.width);
      this.mc = document.createElement('canvas'); this.mc.width = w; this.mc.height = h & ~1; this.mx = this.mc.getContext('2d');
      this.stream = this.mc.captureStream(15); this.type = this.mime();
      this.cycle(); this.timer = setInterval(() => this.cycle(), 3000);
    } catch (e) { this.ok = false; }
  }
  cycle() {
    try {
      const r = new MediaRecorder(this.stream, this.type ? { mimeType: this.type, videoBitsPerSecond: 900000 } : undefined);
      const item = { r, chunks: [], t0: performance.now() };
      r.ondataavailable = e => { if (e.data && e.data.size) item.chunks.push(e.data); };
      r.start(500); this.recs.push(item);
      // stop recorders older than 6.5s
      for (const it of this.recs) if (performance.now() - it.t0 > 6500 && it.r.state === 'recording') it.r.stop();
      this.recs = this.recs.filter(it => performance.now() - it.t0 < 9000);
    } catch (e) { this.ok = false; clearInterval(this.timer); }
  }
  capture(src) {
    if (!this.ok || !this.mx) return;
    if ((this.frame++ & 1) === 0) this.mx.drawImage(src, 0, 0, this.mc.width, this.mc.height);
  }
  stop() { clearInterval(this.timer); for (const it of this.recs) try { if (it.r.state === 'recording') it.r.stop(); } catch (e) {} }
  // returns a Blob of the last ~3-6 s
  async clip() {
    if (!this.ok || !this.recs.length) return null;
    clearInterval(this.timer);
    const live = this.recs.filter(it => it.r.state === 'recording').sort((a, b) => a.t0 - b.t0);
    const it = live.find(x => performance.now() - x.t0 > 2500) || live[0];
    if (!it) return null;
    await new Promise(res => { it.r.onstop = res; try { it.r.requestData(); it.r.stop(); } catch (e) { res(); } });
    for (const o of this.recs) try { if (o.r.state === 'recording') o.r.stop(); } catch (e) {}
    if (!it.chunks.length) return null;
    return new Blob(it.chunks, { type: (this.type || 'video/webm').split(';')[0] });
  }
}
