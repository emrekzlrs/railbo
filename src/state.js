// Persistent player state + economy rules
const KEY = 'railbo_save_v1';
export const HEART_MAX = 5, HEART_MS = 15 * 60 * 1000;
export const PRICES = { continue: [250, 500, 900], hearts: 400, taps3: 150, shield: 300, gold24: 2500 };
export const DAILY = [
  { c: 50 }, { c: 75 }, { c: 100 }, { c: 150 }, { c: 200 }, { c: 250 }, { c: 300, gold12: true },
];

const def = () => ({
  v: 1, coins: 300, hearts: HEART_MAX, heartAt: 0, infUntil: 0,
  stars: {}, best: 0, // best = highest completed level number
  skin: 'theme', skins: ['theme'], goldUntil: 0,
  noAds: false, starterBought: false, purchases: [],
  daily: { last: '', streak: 0, day: 0 },
  settings: { sound: true, music: true, vib: true, notif: true, lang: null },
  stats: { delivered: 0, wins: 0, crashes: 0, threeStars: 0, played: 0, goldUsed: 0, tips: 0 },
  ach: {}, // id -> claimed
  ads: { since: 0, freeCoinsDay: '', freeCoinsN: 0, lastPurchase: 0 },
  league: { week: '', tier: 0, score: 0, lastResult: null },
  pass: { season: -1, xp: 0, premium: false, claimedF: [], claimedP: [] },
  stamps: [], passportClaimed: false,
  seen: {}, // tutorial flags
  contUsed: {}, // level -> continues used
});
export let S = def();
export function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(def(), JSON.parse(raw)); } catch (e) { S = def(); }
  for (const k of Object.keys(def())) if (S[k] === undefined) S[k] = def()[k];
  tickHearts();
  return S;
}
let saveT = null;
export function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 50); }
export function saveNow() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

// ---------- hearts ----------
export function infinite() { return Date.now() < S.infUntil; }
export function tickHearts() {
  if (S.hearts >= HEART_MAX) { S.heartAt = 0; return; }
  const now = Date.now();
  if (!S.heartAt) S.heartAt = now;
  while (S.hearts < HEART_MAX && now - S.heartAt >= HEART_MS) { S.hearts++; S.heartAt += HEART_MS; }
  if (S.hearts >= HEART_MAX) S.heartAt = 0;
}
export function heartMsLeft() { tickHearts(); return S.hearts >= HEART_MAX ? 0 : HEART_MS - (Date.now() - S.heartAt); }
export function loseHeart() { if (infinite()) return; tickHearts(); if (S.hearts >= HEART_MAX) S.heartAt = Date.now(); S.hearts = Math.max(0, S.hearts - 1); save(); }
export function canPlay() { tickHearts(); return infinite() || S.hearts > 0; }
export function refillHearts() { S.hearts = HEART_MAX; S.heartAt = 0; save(); }

// ---------- coins ----------
export function addCoins(n) { S.coins += Math.round(n); save(); }
export function spend(n) { if (S.coins < n) return false; S.coins -= n; save(); return true; }
export function goldActive() { return Date.now() < S.goldUntil; }
export function addGold(hours) { S.goldUntil = Math.max(Date.now(), S.goldUntil) + hours * 3600e3; S.stats.goldUsed++; save(); }

// level reward
export function levelCoins(stars, boss) { const base = [0, 20, 35, 50][stars]; return (boss ? 2 : 1) * base; }

// ---------- daily ----------
export function today() { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function yesterday() { const d = new Date(Date.now() - 864e5); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
export function dailyAvailable() { return S.daily.last !== today(); }
export function dailyIndex() { // which day (0..6) will be claimed next
  if (S.daily.last === yesterday()) return S.daily.day % 7;
  if (S.daily.last === today()) return (S.daily.day + 6) % 7;
  return 0;
}
export function claimDaily(mult = 1) {
  if (!dailyAvailable()) return null;
  const cont = S.daily.last === yesterday();
  const idx = cont ? S.daily.day % 7 : 0;
  S.daily.streak = cont ? S.daily.streak + 1 : 1;
  S.daily.day = idx + 1; S.daily.last = today();
  const r = DAILY[idx];
  addCoins(r.c * mult);
  if (r.gold12) addGold(12);
  save(); return { idx, ...r };
}

// ---------- season pass ----------
export const PASS_TIERS = 20, PASS_PTS = 250, SEASON_DAYS = 30;
const EPOCH = Date.UTC(2026, 11, 1); // season 1 starts 1 Dec 2026
export function season() { return Math.max(0, Math.floor((Date.now() - EPOCH) / (SEASON_DAYS * 864e5))) + 1; }
export function seasonDaysLeft() { const s = season() - 1; const end = EPOCH + (s + 1) * SEASON_DAYS * 864e5; return Math.max(1, Math.ceil((end - Date.now()) / 864e5)); }
export function passSync() { const s = season(); if (S.pass.season !== s) S.pass = { season: s, xp: 0, premium: false, claimedF: [], claimedP: [] }; }
export function passAdd(pts) { passSync(); S.pass.xp = Math.min(S.pass.xp + pts, PASS_TIERS * PASS_PTS); save(); }
export function passTier() { passSync(); return Math.floor(S.pass.xp / PASS_PTS); }
// reward table: [free, premium]; types: c=coins, h=hearts refill, t=taps?, chest, skin, gold(hours)
export const PASS_REWARDS = [];
for (let i = 1; i <= PASS_TIERS; i++) {
  const f = i % 5 === 0 ? { chest: 1 } : i % 3 === 0 ? { inf: 1 } : { c: 100 + i * 10 };
  let p = i % 4 === 0 ? { chest: 2 } : { c: 250 + i * 25 };
  if (i === 7) p = { gold: 12 }; if (i === 12) p = { skin: 'redexp' }; if (i === 20) p = { skin: 'nightexp' }; if (i === 16) p = { gold: 24 };
  PASS_REWARDS.push([f, p]);
}

// ---------- league ----------
export function weekId(d = new Date()) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - day); return t.toISOString().slice(0, 10);
}
export function weekMsLeft() { const t = new Date(weekId() + 'T00:00:00Z'); return t.getTime() + 7 * 864e5 - Date.now(); }

export function stamp(world) { if (!S.stamps.includes(world)) { S.stamps.push(world); save(); return true; } return false; }

export function ownSkin(id) { if (!S.skins.includes(id)) { S.skins.push(id); save(); } }
