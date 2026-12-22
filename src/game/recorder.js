// Records only the last seconds of a level as a small video for sharing (one recorder, so play stays smooth).
export class Recorder {
  constructor() { this.ok = typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream; this.chunks = []; this.n = 0; }
  mime() {
    for (const m of ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm']) if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(m)) return m;
    return '';
  }
  start(src) {
    if (!this.ok || this.r) return;
    try {
      const w = 360, h = Math.round(360 * src.height / src.width) & ~1;
      this.mc = document.createElement('canvas'); this.mc.width = w; this.mc.height = h; this.mx = this.mc.getContext('2d');
      this.type = this.mime(); this.r = new MediaRecorder(this.mc.captureStream(15), this.type ? { mimeType: this.type, videoBitsPerSecond: 900000 } : undefined);
      this.r.ondataavailable = e => { if (e.data && e.data.size) this.chunks.push(e.data); };
      this.r.start();
    } catch (e) { this.ok = false; this.r = null; }
  }
  capture(src) { if (this.r && this.r.state === 'recording' && (this.n++ & 3) === 0) this.mx.drawImage(src, 0, 0, this.mc.width, this.mc.height); }
  stop() { this.done = this.done || new Promise(res => { if (!this.r || this.r.state !== 'recording') return res(); this.r.onstop = res; try { this.r.stop(); } catch (e) { res(); } }); return this.done; }
  async clip() { if (!this.r) return null; await this.stop(); return this.chunks.length ? new Blob(this.chunks, { type: (this.type || 'video/webm').split(';')[0] }) : null; }
}
