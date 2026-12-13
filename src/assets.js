// Image + audio asset loading
import { S } from './state.js';
export let M = {};
const IMG = {};
const BASE = './';
export async function loadManifest() { M = await (await fetch(BASE + 'a/manifest.json')).json(); }
export function img(key) {
  let im = IMG[key];
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = BASE + 'a/' + key + '.webp'; IMG[key] = im; }
  return im;
}
export function url(key) { return BASE + 'a/' + key + '.webp'; }
export function preload(keys, onProgress) {
  let done = 0;
  return Promise.all(keys.map(k => new Promise(res => {
    const im = img(k);
    let d0 = false; const fin = () => { if (d0) return; d0 = true; done++; onProgress && onProgress(done / keys.length); res(); };
    if (im.complete) fin(); else { im.onload = fin; im.onerror = fin; setTimeout(fin, 8000); }
  })));
}
export function ready(key) { const im = IMG[key]; return im && im.complete && im.naturalWidth > 0; }
export function meta(key) { return M[key] || { w: 1, h: 1 }; }

// ---------------- audio ----------------
let ctx = null, buf = {}, musicSrc = null, musicGain = null, sfxGain = null;
const SFX = ['switch', 'tap', 'locked', 'ice', 'horn', 'deliver', 'wrong', 'crash', 'coin', 'star', 'win', 'lose', 'button', 'whoosh', 'signal', 'moo', 'bell', 'tip'];
export function audioUnlock() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    sfxGain = ctx.createGain(); sfxGain.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.55; musicGain.connect(ctx.destination);
    [...SFX, 'music'].forEach(async n => {
      try { const r = await fetch(BASE + 's/' + n + '.mp3'); const ab = await r.arrayBuffer(); buf[n] = await ctx.decodeAudioData(ab); if (n === 'music') musicUpdate(); } catch (e) {}
    });
  } catch (e) {}
}
export function sfx(n, vol = 1, rate = 1) {
  if (!ctx || !S.settings.sound || !buf[n]) return;
  const s = ctx.createBufferSource(); s.buffer = buf[n]; s.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = vol; s.connect(g); g.connect(sfxGain); s.start();
}
export function musicUpdate() {
  if (!ctx || !buf.music) return;
  if (S.settings.music && !musicSrc) {
    musicSrc = ctx.createBufferSource(); musicSrc.buffer = buf.music; musicSrc.loop = true; musicSrc.connect(musicGain); musicSrc.start();
  } else if (!S.settings.music && musicSrc) { try { musicSrc.stop(); } catch (e) {} musicSrc = null; }
}
export function audioPause(p) { if (!ctx) return; if (p) ctx.suspend(); else ctx.resume(); }
