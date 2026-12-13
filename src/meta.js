// League, achievements, chests
import { S, save, weekId, weekMsLeft, addCoins } from './state.js';
import { rng } from './engine/geom.js';

const BOT_NAMES = ['Kenji', 'Ayşe K.', 'Luca', 'Emma', 'Mert', 'Hana', 'Oliver', 'Deniz', 'Sofia', 'Mateo', 'Yuki', 'Elif', 'Noah', 'Chiara', 'Can', 'Lena', 'Hugo', 'Zeynep', 'Aiko', 'Marco', 'Nora', 'Emir', 'Lucas', 'Mila'];
export const TIERS = ['bronze', 'silver', 'gold', 'diamond'];

export function leagueSync() {
  const w = weekId();
  if (S.league.week === w) return null;
  let result = null;
  if (S.league.week) { // finish previous week
    const prev = standings(S.league.week, S.league.tier, S.league.score, 1);
    const rank = prev.findIndex(p => p.me) + 1;
    let tier = S.league.tier;
    if (rank <= 3 && tier < 3) tier++; else if (rank >= 9 && tier > 0) tier--;
    const coins = rank === 1 ? 1000 : rank <= 3 ? 500 : rank <= 6 ? 150 : 0;
    result = { rank, from: S.league.tier, to: tier, coins };
    S.league.tier = tier; S.league.lastResult = result;
    if (coins) addCoins(coins);
  }
  S.league.week = w; S.league.score = 0; save();
  return result;
}
// 9 rival bots + player; progress = fraction of week elapsed (0..1)
export function standings(week = S.league.week, tier = S.league.tier, myScore = S.league.score, progress) {
  const r = rng(hash(week + ':' + tier));
  if (progress === undefined) progress = 1 - weekMsLeft() / (7 * 864e5);
  const base = [60, 110, 170, 240][tier];
  const used = new Set(); const bots = [];
  for (let i = 0; i < 9; i++) {
    let n; do { n = BOT_NAMES[Math.floor(r() * BOT_NAMES.length)]; } while (used.has(n)); used.add(n);
    const final = Math.round(base * (0.45 + r() * 1.1));
    const curve = 0.7 + r() * 0.6;
    const sc = Math.round(final * Math.pow(Math.max(0, Math.min(1, progress)), curve));
    bots.push({ name: n, score: sc, color: i });
  }
  bots.push({ name: null, score: myScore, me: true });
  bots.sort((a, b) => b.score - a.score || (a.me ? -1 : 1));
  return bots;
}
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

// ---------- achievements ----------
export const ACH = [
  { id: 'first', need: s => s.stats.delivered >= 1, prog: s => [Math.min(1, s.stats.delivered), 1], c: 50, tr: 'İlk Teslimat', en: 'First Delivery' },
  { id: 'd100', need: s => s.stats.delivered >= 100, prog: s => [s.stats.delivered, 100], c: 200, tr: '100 Tren Teslim Et', en: 'Deliver 100 Trains' },
  { id: 'd500', need: s => s.stats.delivered >= 500, prog: s => [s.stats.delivered, 500], c: 500, tr: '500 Tren Teslim Et', en: 'Deliver 500 Trains' },
  { id: 'd2000', need: s => s.stats.delivered >= 2000, prog: s => [s.stats.delivered, 2000], c: 1500, tr: '2.000 Tren Teslim Et', en: 'Deliver 2,000 Trains' },
  { id: 's10', need: s => s.stats.threeStars >= 10, prog: s => [s.stats.threeStars, 10], c: 200, tr: '10 Bölümde 3 Yıldız', en: '3 Stars on 10 Levels' },
  { id: 's50', need: s => s.stats.threeStars >= 50, prog: s => [s.stats.threeStars, 50], c: 600, tr: '50 Bölümde 3 Yıldız', en: '3 Stars on 50 Levels' },
  { id: 's150', need: s => s.stats.threeStars >= 150, prog: s => [s.stats.threeStars, 150], c: 1500, tr: '150 Bölümde 3 Yıldız', en: '3 Stars on 150 Levels' },
  { id: 'w1', need: s => s.best >= 50, prog: s => [Math.min(s.best, 50), 50], c: 500, tr: 'Türkiye\'yi Bitir', en: 'Finish Türkiye' },
  { id: 'w2', need: s => s.best >= 100, prog: s => [Math.max(0, Math.min(s.best - 50, 50)), 50], c: 600, tr: 'İtalya\'yı Bitir', en: 'Finish Italy' },
  { id: 'w3', need: s => s.best >= 150, prog: s => [Math.max(0, Math.min(s.best - 100, 50)), 50], c: 700, tr: 'Japonya\'yı Bitir', en: 'Finish Japan' },
  { id: 'w4', need: s => s.best >= 200, prog: s => [Math.max(0, Math.min(s.best - 150, 50)), 50], c: 800, tr: 'İsviçre\'yi Bitir', en: 'Finish Switzerland' },
  { id: 'w5', need: s => s.best >= 250, prog: s => [Math.max(0, Math.min(s.best - 200, 50)), 50], c: 900, tr: 'Metropol\'ü Bitir', en: 'Finish Metropolis' },
  { id: 'w6', need: s => s.best >= 300, prog: s => [Math.max(0, Math.min(s.best - 250, 50)), 50], c: 2000, tr: 'Gece Ekspresi\'ni Bitir', en: 'Finish Night Express' },
  { id: 'streak7', need: s => s.daily.streak >= 7, prog: s => [Math.min(s.daily.streak, 7), 7], c: 300, tr: '7 Günlük Seri', en: '7-Day Streak' },
  { id: 'skins3', need: s => s.skins.length >= 3, prog: s => [s.skins.length, 3], c: 300, tr: '3 Tren Topla', en: 'Collect 3 Trains' },
  { id: 'tips20', need: s => s.stats.tips >= 20, prog: s => [s.stats.tips, 20], c: 300, tr: '20 Bahşiş Kazan', en: 'Earn 20 Tips' },
  { id: 'gold', need: s => s.stats.goldUsed >= 1, prog: s => [Math.min(s.stats.goldUsed, 1), 1], c: 200, tr: 'Altın Treni Kullan', en: 'Use the Golden Train' },
];
export function achPending() { return ACH.filter(a => a.need(S) && !S.ach[a.id]).length; }
export function claimAch(id) { const a = ACH.find(x => x.id === id); if (!a || S.ach[id] || !a.need(S)) return 0; S.ach[id] = 1; addCoins(a.c); save(); return a.c; }

// chest: level 1 small, 2 big
export function openChest(level = 1) {
  const r = Math.random;
  const coins = level === 1 ? 150 + Math.round(r() * 45) * 10 : 450 + Math.round(r() * 75) * 10;
  addCoins(coins);
  let inf = 0; if (r() < (level === 1 ? 0.25 : 0.5)) { inf = 1; S.infUntil = Math.max(Date.now(), S.infUntil) + 3600e3; save(); }
  return { coins, inf };
}
