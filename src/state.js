// Persistent player state + economy rules
const KEY = 'railbo_save_v1';
export const HEART_BASE = 5;
export const heartMax = () => HEART_BASE + ((S && S.up && S.up.heartCap) || 0);
export const heartMs = () => [15, 12, 10][(S && S.up && S.up.refill) || 0] * 60 * 1000;
export const PRICES = { continue: [250, 500, 900], hearts: 400, taps3: 150, moves5: [200, 350, 500], shield: 300, gold24: 2500 };
export const DAILY = [
  { c: 50 }, { c: 75 }, { c: 100 }, { c: 150 }, { c: 200 }, { c: 250 }, { c: 300, gold12: true },
];

const def = () => ({
  v: 1, coins: 300, hearts: HEART_BASE, heartAt: 0, infUntil: 0,
  m3: {}, // finished match-3 stages: level -> stars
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
  up: { magnet: 0, heartCap: 0, refill: 0, far: 0 }, // workshop upgrades (permanent)
  binoc: 0, // levels left with binoculars (3 upcoming trains visible)
  quests: { day: '', list: [] },
  express: { week: '', done: [] },
});
export let S = def();
export function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(def(), JSON.parse(raw)); } catch (e) { S = def(); }
  for (const k of Object.keys(def())) if (S[k] === undefined) S[k] = def()[k];
  S.up = Object.assign(def().up, S.up);
  tickHearts();
  return S;
}
let saveT = null;
export function save() { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }, 50); }
export function saveNow() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

// ---------- hearts ----------
export function infinite() { return Date.now() < S.infUntil; }
export function tickHearts() {
  const HM = heartMax(), HMS = heartMs();
  if (S.hearts >= HM) { S.heartAt = 0; return; }
  const now = Date.now();
  if (!S.heartAt) S.heartAt = now;
  while (S.hearts < HM && now - S.heartAt >= HMS) { S.hearts++; S.heartAt += HMS; }
  if (S.hearts >= HM) S.heartAt = 0;
}
export function heartMsLeft() { tickHearts(); return S.hearts >= heartMax() ? 0 : heartMs() - (Date.now() - S.heartAt); }
export function loseHeart() { if (infinite()) return; tickHearts(); if (S.hearts >= heartMax()) S.heartAt = Date.now(); S.hearts = Math.max(0, S.hearts - 1); save(); }
export function canPlay() { tickHearts(); return infinite() || S.hearts > 0; }
export function refillHearts() { S.hearts = heartMax(); S.heartAt = 0; save(); }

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

// ---------- workshop (permanent upgrades) ----------
export const UPGRADES = [
  { id: 'magnet', icon: 'coin', prices: [2000, 5000, 10000, 20000, 40000] }, // +10% coins per level
  { id: 'heartCap', icon: 'heart', prices: [4000, 12000] },                  // max hearts 5 -> 6 -> 7
  { id: 'refill', icon: 'clock', prices: [3000, 9000] },                     // heart refill 15 -> 12 -> 10 min
  { id: 'far', icon: 'ic_binoc', prices: [6000, 15000, 35000] },               // upcoming trains visible 1/2/3
];
export function upgradePrice(id) { const u = UPGRADES.find(x => x.id === id), l = S.up[id] || 0; return l < u.prices.length ? u.prices[l] : 0; }
export function buyUpgrade(id) {
  const pr = upgradePrice(id); if (!pr || !spend(pr)) return false;
  S.up[id] = (S.up[id] || 0) + 1; if (id === 'heartCap') S.hearts++; save(); return true;
}
export const farLevel = () => Math.max(S.up.far || 0, S.pass && S.pass.premium ? 1 : 0);
// how many upcoming trains the departures board shows
export function previewCount(lv) {
  const base = lv.n <= 15 ? 3 : lv.n <= 24 ? 1 : (lv.peek ? 1 : 0);
  return S.binoc > 0 ? 3 : Math.max(base, farLevel());
}
export const comboMult = streak => streak >= 10 ? 2 : streak >= 7 ? 1.5 : streak >= 4 ? 1.2 : 1;
export const magnetMult = () => 1 + 0.1 * (S.up.magnet || 0);

// ---------- pre-level boosters ----------
export const BOOSTS = [
  { id: 'slow', icon: 'clock', price: 200 },
  { id: 'taps', icon: 'lever', price: 150 },
  { id: 'shield', icon: 'ic_shield', price: 300 },
  { id: 'deice', icon: 'w_ice', price: 250, only: lv => !!(lv.frozen && lv.frozen.length) },
  { id: 'binoc', icon: 'ic_binoc', price: 300 },
];
export const BINOC_LEVELS = 5;

// ---------- daily quests ----------
const QPOOL = [
  { id: 'win', goal: [3, 5], c: [80, 130] },
  { id: 'deliver', goal: [25, 45], c: [80, 130] },
  { id: 'three', goal: [2, 3], c: [100, 150] },
  { id: 'combo', goal: [1, 2], c: [100, 150] },
  { id: 'clean', goal: [2, 3], c: [90, 140] }, // win without any crash
  { id: 'boost', goal: [1, 1], c: [60, 60] },  // use a booster
];
function dayRng(str) { let x = 0; for (const ch of str) x = (x * 31 + ch.charCodeAt(0)) % 2147483647; x = x || 7; return () => (x = (x * 16807) % 2147483647) / 2147483647; }
export function questsSync() {
  const d = today(); if (S.quests.day === d && S.quests.list.length) return S.quests.list;
  const r = dayRng(d + ':q'), pool = QPOOL.slice(), list = [];
  while (list.length < 3) { const q = pool.splice(Math.floor(r() * pool.length), 1)[0]; const k = r() < 0.5 ? 0 : 1; list.push({ id: q.id, goal: q.goal[k], c: q.c[k], p: 0, claimed: false }); }
  S.quests = { day: d, list }; save(); return list;
}
export function questAdd(id, n = 1) { questsSync(); for (const q of S.quests.list) if (q.id === id && !q.claimed) q.p = Math.min(q.goal, q.p + n); save(); }
export function questsReady() { questsSync(); return S.quests.list.filter(q => q.p >= q.goal && !q.claimed).length; }

// ---------- weekend express event ----------
export const EXPRESS_FROM = 20, EXPRESS_N = 5;
export function expressOpen(d = new Date()) { const g = d.getDay(); return g === 6 || g === 0; }
export function expressMsLeft() { // until it opens (weekday) or closes (weekend)
  const d = new Date(), t0 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const g = d.getDay(); const add = g === 6 ? 2 : g === 0 ? 1 : 6 - g;
  return new Date(t0.getTime() + add * 864e5).getTime() - d.getTime();
}
export function expressLevels() {
  const wk = weekId(); if (S.express.week !== wk) { S.express = { week: wk, done: [], picks: null }; }
  if (!S.express.picks) {
    const lo = Math.min(Math.max(S.best + 6, 26), 270), r = dayRng(wk + ':x'), set = new Set();
    while (set.size < EXPRESS_N) set.add(lo + Math.floor(r() * 30));
    S.express.picks = [...set].sort((a, b) => a - b); save();
  }
  return S.express.picks;
}
