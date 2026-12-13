// Native bridges (ads, purchases, notifications, share, haptics) with web fallbacks.
import { Capacitor } from '@capacitor/core';
import { AD_UNITS, ADS_TEST, PRODUCTS } from './config.js';

export const isNative = Capacitor.isNativePlatform();
export const platform = Capacitor.getPlatform(); // 'web' | 'android' | 'ios'

// ---------------- Haptics ----------------
let Haptics = null;
export async function haptic(kind = 'light') {
  if (!isNative) { if (navigator.vibrate) navigator.vibrate(kind === 'heavy' ? 60 : 12); return; }
  try {
    if (!Haptics) Haptics = (await import('@capacitor/haptics')).Haptics;
    if (kind === 'heavy') await Haptics.notification({ type: 'ERROR' });
    else await Haptics.impact({ style: kind === 'medium' ? 'MEDIUM' : 'LIGHT' });
  } catch (e) {}
}

// ---------------- Ads ----------------
let AdMob = null, adReady = { inter: false, reward: false }, adInit = false;
const units = () => AD_UNITS[platform] || AD_UNITS.android;
export async function adsInit() {
  if (!isNative || adInit) return;
  try {
    AdMob = (await import('@capacitor-community/admob')).AdMob;
    await AdMob.initialize({ initializeForTesting: ADS_TEST });
    try { // GDPR / UMP consent
      const info = await AdMob.requestConsentInfo();
      if (info.isConsentFormAvailable && info.status === 'REQUIRED') await AdMob.showConsentForm();
    } catch (e) {}
    if (platform === 'ios') { try { const st = await AdMob.trackingAuthorizationStatus(); if (st.status === 'notDetermined') await AdMob.requestTrackingAuthorization(); } catch (e) {} }
    adInit = true;
    prepInter(); prepReward();
  } catch (e) { console.warn('ads init', e); }
}
async function prepInter() { if (!AdMob) return; try { await AdMob.prepareInterstitial({ adId: units().interstitial, isTesting: ADS_TEST }); adReady.inter = true; } catch (e) { adReady.inter = false; setTimeout(prepInter, 30000); } }
async function prepReward() { if (!AdMob) return; try { await AdMob.prepareRewardVideoAd({ adId: units().rewarded, isTesting: ADS_TEST }); adReady.reward = true; } catch (e) { adReady.reward = false; setTimeout(prepReward, 30000); } }

export async function showInterstitial() {
  if (!isNative) return webFakeAd('Reklam (test)', false);
  if (!adReady.inter) { prepInter(); return false; }
  adReady.inter = false;
  try { await AdMob.showInterstitial(); return true; } catch (e) { return false; } finally { setTimeout(prepInter, 500); }
}
// resolves true only if the user earned the reward
export async function showRewarded() {
  if (!isNative) return webFakeAd('Ödüllü reklam (test)', true);
  if (!adReady.reward) { prepReward(); return false; }
  adReady.reward = false;
  let rewarded = false; let h;
  try {
    h = await AdMob.addListener('onRewardedVideoAdReward', () => { rewarded = true; });
    const r = await AdMob.showRewardVideoAd();
    if (r && (r.amount !== undefined || r.type)) rewarded = true;
  } catch (e) {} finally { try { h && h.remove(); } catch (e) {} setTimeout(prepReward, 500); }
  return rewarded;
}
export function rewardedReady() { return !isNative || adReady.reward; }
function webFakeAd(title, reward) {
  return new Promise(res => {
    const d = document.createElement('div'); d.className = 'fakead';
    d.innerHTML = `<div>${title}<br><small>1.5 sn</small></div>`;
    document.body.appendChild(d);
    setTimeout(() => { d.remove(); res(true); }, 1500);
  });
}

// ---------------- Purchases ----------------
let store = null; const listeners = new Set(); const owned = new Set();
export function onPurchase(fn) { listeners.add(fn); }
export async function iapInit() {
  if (!isNative) return;
  await new Promise(r => (window.CdvPurchase ? r() : document.addEventListener('deviceready', r, { once: true })));
  const C = window.CdvPurchase; if (!C) return;
  store = C.store;
  const plat = platform === 'ios' ? C.Platform.APPLE_APPSTORE : C.Platform.GOOGLE_PLAY;
  store.register(PRODUCTS.map(p => ({ id: p.id, platform: plat,
    type: p.type === 'consumable' ? C.ProductType.CONSUMABLE : C.ProductType.NON_CONSUMABLE })));
  store.when()
    .approved(tx => { tx.products.forEach(pr => grant(pr.id, tx)); tx.finish(); })
    .productUpdated(p => { if (p.owned) { owned.add(p.id); listeners.forEach(f => f({ id: p.id, restore: true })); } });
  try { await store.initialize([plat]); } catch (e) { console.warn('iap', e); }
}
const granted = new Set();
function grant(id, tx) {
  const key = (tx && tx.transactionId) ? tx.transactionId + ':' + id : null;
  if (key && granted.has(key)) return; if (key) granted.add(key);
  try { const g = JSON.parse(localStorage.getItem('railbo_tx') || '[]'); if (key && g.includes(key)) return; if (key) { g.push(key); localStorage.setItem('railbo_tx', JSON.stringify(g.slice(-200))); } } catch (e) {}
  listeners.forEach(f => f({ id }));
}
export function priceOf(id) {
  const p = PRODUCTS.find(x => x.id === id);
  if (store) { const sp = store.get(id); if (sp && sp.pricing && sp.pricing.price) return sp.pricing.price; }
  return p ? p.price : '';
}
export async function buy(id) {
  if (!isNative) { // web/dev: simulate
    await webFakeAd('Satın alma (test)', true); listeners.forEach(f => f({ id })); return true;
  }
  if (!store) return false;
  const p = store.get(id); if (!p) return false;
  const offer = p.getOffer(); if (!offer) return false;
  const err = await offer.order();
  return !err;
}
export async function restore() { if (store) { try { await store.restorePurchases(); } catch (e) {} } }

// ---------------- Notifications ----------------
let LN = null;
export async function notifInit() {
  if (!isNative) return;
  try { LN = (await import('@capacitor/local-notifications')).LocalNotifications; const p = await LN.checkPermissions(); if (p.display !== 'granted') await LN.requestPermissions(); } catch (e) { LN = null; }
}
export async function schedule(list) { // [{id, title, body, at:Date}]
  if (!LN) return;
  try {
    await LN.cancel({ notifications: [1, 2, 3, 4].map(id => ({ id })) });
    const now = Date.now();
    const n = list.filter(x => x.at.getTime() > now + 60000).map(x => ({ id: x.id, title: x.title, body: x.body, schedule: { at: x.at, allowWhileIdle: true } }));
    if (n.length) await LN.schedule({ notifications: n });
  } catch (e) {}
}

// ---------------- Share ----------------
export async function shareFile(blob, name, text) {
  if (!isNative) {
    try { const f = new File([blob], name, { type: blob.type }); if (navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text }); return; } } catch (e) {}
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; a.click(); return;
  }
  const { Filesystem, Directory } = await import('@capacitor/filesystem');
  const { Share } = await import('@capacitor/share');
  const b64 = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(String(fr.result).split(',')[1]); fr.readAsDataURL(blob); });
  const w = await Filesystem.writeFile({ path: name, data: b64, directory: Directory.Cache });
  await Share.share({ title: 'Railbo', text, files: [w.uri] });
}

export async function openUrl(url) { window.open(url, '_blank'); }
