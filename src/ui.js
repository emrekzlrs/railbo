// DOM UI: helpers, home map, menus, modals
import { url, meta, sfx, musicUpdate, img } from './assets.js';
import { t, placeName, getLang, setLang } from './i18n.js';
import { S, save, heartMsLeft, infinite, goldActive, PRICES, spend, addCoins, dailyAvailable, dailyIndex, claimDaily, DAILY,
  passSync, passTier, PASS_TIERS, PASS_PTS, PASS_REWARDS, season, seasonDaysLeft, refillHearts, addGold, ownSkin, weekMsLeft,
  heartMax, UPGRADES, upgradePrice, buyUpgrade, farLevel, BOOSTS, BINOC_LEVELS, questsSync, questsReady, passAdd, today, expressOpen, expressMsLeft, expressLevels, EXPRESS_FROM, EXPRESS_N } from './state.js';
import { WORLDS, SKINS, FACTS } from './worlds.js';
import { ACH, achPending, claimAch, standings, TIERS, openChest } from './meta.js';
import { PRODUCTS, VERSION, PRIVACY_URL } from './config.js';
import STAGES from './data/match.json';
import { buy, priceOf, restore, showRewarded, openUrl } from './native.js';

export const $ = (sel, r = document) => r.querySelector(sel);
export function h(tag, cls = '', html = '', style = '') {
  const e = document.createElement(tag); if (cls) e.className = cls; if (html) e.innerHTML = html; if (style) e.style.cssText = style; return e;
}
export const bg = k => `url(${url(k)})`;
export function icon(k, w = 2.4, extra = '') { return `<i class="icon" style="width:${w}rem;height:${w}rem;background-image:${bg(k)};${extra}"></i>`; }
const BTN = { green: 'btn_green', red: 'btn_red', yellow: 'btn_yellow' };
const STROKE = { green: 'green', red: 'red', yellow: 'yel' };
export function button(kind, label, onClick, o = {}) {
  const hgt = o.h || (o.sub ? 6.2 : 5.4), key = BTN[kind], m = meta(key);
  const cap = hgt * (m.w * 0.34) / m.h;
  const b = h('div', 'btn' + (o.cls ? ' ' + o.cls : ''));
  b.style.cssText = `height:${hgt}rem;width:${o.w || 24}rem;border-width:0 ${cap}rem;border-image:${bg(key)} 0 34% fill / 0 ${cap}rem stretch;${o.style || ''}`;
  b.innerHTML = `${o.icon ? `<span class="ico" style="background-image:${bg(o.icon)}"></span>` : ''}${o.play ? '<span class="ico" style="background:none"><svg viewBox="0 0 24 18" width="100%" height="100%"><rect x="1" y="1" width="22" height="16" rx="4" fill="#fff"/><path d="M9 5l7 4-7 4z" fill="#c0392b"/></svg></span>' : ''}
    <span class="lbl ot ${STROKE[kind]}" style="font-size:${o.size || 2.1}rem">${label}</span>${o.sub ? `<span class="sub ot thin ${STROKE[kind]}">${o.sub}</span>` : ''}`;
  b.onclick = e => { e.stopPropagation(); sfx('button'); onClick && onClick(e); };
  return b;
}
export function panel(key, wRem, hRem) {
  const m = meta(key), topH = wRem * (m.h * .30) / m.w, botH = wRem * (m.h * .28) / m.w;
  const p = h('div', 'modal');
  p.style.cssText = `width:${wRem}rem;min-height:${Math.max(hRem, topH + botH)}rem;border-style:solid;border-color:transparent;border-width:${topH}rem 0 ${botH}rem 0;border-image:${bg(key)} 30% 0 28% 0 fill / ${topH}rem 0 ${botH}rem 0 stretch;`;
  p._top = topH; return p;
}
let root;
export function setRoot(r) { root = r; }
export function toast(msg, ms = 1600) { const d = h('div', 'toast', msg); root.appendChild(d); setTimeout(() => d.remove(), ms); }
export function modal(build, o = {}) {
  const sc = h('div', 'scrim');
  const close = () => { sc.remove(); o.onClose && o.onClose(); };
  const content = build(close);
  sc.appendChild(content);
  if (o.dismiss) sc.onclick = e => { if (e.target === sc) close(); };
  root.appendChild(sc); return { el: sc, close };
}
export function confetti(container, n = 34) {
  for (let i = 0; i < n; i++) {
    const c = h('div', 'conf'); c.style.left = Math.random() * 100 + '%'; c.style.top = '-5rem';
    c.style.backgroundImage = bg('conf' + (1 + (i % 4))); c.style.animationDuration = (1.8 + Math.random() * 1.6) + 's'; c.style.animationDelay = (Math.random() * .6) + 's';
    container.appendChild(c);
  }
}
export function fmt(n) { return Math.round(n).toLocaleString(getLang() === 'tr' ? 'tr-TR' : 'en-US'); }
export function fmtTime(ms) { const s = Math.max(0, Math.ceil(ms / 1000)); const hh = Math.floor(s / 3600), mm = Math.floor(s % 3600 / 60), ss = s % 60; return hh ? `${hh}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${mm}:${String(ss).padStart(2, '0')}`; }
export function fmtDur(ms) { const d = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 3600e3); return getLang() === 'tr' ? `${d}g ${hh}s` : `${d}d ${hh}h`; }
export function closeBtn(onClick, style) { const c = h('div', 'close', '✕', style || 'right:-1rem;top:-1rem'); c.onclick = e => { e.stopPropagation(); sfx('button'); onClick(); }; return c; }

// ---------------- top resource bar ----------------
export function topBar(app) {
  const bar = h('div', 'topbar');
  const stars = Object.values(S.stars).reduce((a, b) => a + b, 0);
  bar.innerHTML = `<div class="pill" data-k="stars"><span class="pi" style="background-image:${bg('star')}"></span>${stars}/900</div>
    <div class="pill" data-k="coins"><span class="pi" style="background-image:${bg('coin')}"></span><span class="cv">${fmt(S.coins)}</span><span class="plus" style="background-image:${bg('btn_green')}">+</span></div>
    <div class="pill" data-k="hearts"><span class="pi" style="background-image:${bg('heart')}"><b class="ot thin red" style="position:absolute;left:50%;top:52%;transform:translate(-50%,-50%);font-size:1.5rem">${infinite() ? '∞' : S.hearts}</b></span><small class="ht">${t('hearts_full')}</small></div>`;
  bar.querySelector('[data-k=coins]').onclick = () => { sfx('button'); app.openShop(); };
  bar.querySelector('[data-k=hearts]').onclick = () => { sfx('button'); app.heartsModal(); };
  const upd = () => {
    const ht = bar.querySelector('.ht'); if (!ht) return;
    const ms = heartMsLeft();
    ht.textContent = infinite() ? fmtTime(S.infUntil - Date.now()) : (S.hearts >= heartMax() ? t('hearts_full') : fmtTime(ms));
    bar.querySelector('.cv').textContent = fmt(S.coins);
    bar.querySelector('[data-k=hearts] b').textContent = infinite() ? '∞' : S.hearts;
  };
  upd(); bar._iv = setInterval(upd, 1000); bar._upd = upd;
  return bar;
}

// ---------------- HOME (level map) ----------------
export function buildHome(app) {
  const layer = h('div', 'layer');
  const w = app.viewWorld, W = WORLDS[w];
  layer.style.background = `${bg(W.ground)} 0 0 / 27rem 27rem repeat`;
  const map = h('div', 'map'); layer.appendChild(map);
  const inner = h('div', 'mapinner'); map.appendChild(inner);
  const STEP = 12, TOP = 26, n0 = w * 50;
  const H_ = TOP + 50 * STEP + 22;
  inner.style.height = H_ + 'rem';
  const pos = i => { const y = TOP + (49 - i) * STEP; const x = 27 + 13 * Math.sin(i * 0.85) + 4 * Math.sin(i * 2.1); return [x, y]; };
  // path
  const pts = []; for (let i = 0; i < 50; i++) pts.push(pos(i));
  const svgNS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('viewBox', `0 0 54 ${H_}`); svg.setAttribute('preserveAspectRatio', 'none');
  svg.style.cssText = `position:absolute;left:0;top:0;width:100%;height:${H_}rem`;
  let d = `M ${pts[0][0]} ${pts[0][1]}`; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; d += ` C ${a[0]} ${(a[1] + b[1]) / 2} ${b[0]} ${(a[1] + b[1]) / 2} ${b[0]} ${b[1]}`; }
  for (const [c, wd, da] of [['rgba(60,40,20,.5)', 1.5, ''], ['#f3e2c0', 0.9, '0.1 1.4']]) {
    const p = document.createElementNS(svgNS, 'path'); p.setAttribute('d', d); p.setAttribute('fill', 'none'); p.setAttribute('stroke', c); p.setAttribute('stroke-width', wd);
    p.setAttribute('stroke-linecap', 'round'); if (da) p.setAttribute('stroke-dasharray', da); svg.appendChild(p);
  }
  inner.appendChild(svg);
  // decor
  let seed = w * 977 + 13; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const dec = W.decor, all = [...dec.trees, ...dec.trees, ...dec.houses];
  for (let k = 0; k < 220; k++) {
    const y = 4 + r() * (H_ - 8), x = r() < 0.5 ? 2 + r() * 11 : 41 + r() * 11;
    const pi = Math.round(Math.max(0, Math.min(49, 49 - (y - TOP) / STEP))); const [px] = pos(pi);
    if (Math.abs(px - x) < 9) continue;
    const id = all[Math.floor(r() * all.length)], sz = 5 + r() * 3.5;
    const e = h('div', 'deco'); e.style.cssText = `left:${x}rem;top:${y}rem;width:${sz}rem;height:${sz}rem;background:${bg(`d_${W.id}_${id}`)} center/contain no-repeat, radial-gradient(closest-side,rgba(20,30,15,.38),transparent) 50% 105%/100% 34% no-repeat`;
    inner.appendChild(e);
  }
  // landmark near the top and world tunnel near the bottom
  const lm = h('div', 'deco'); lm.style.cssText = `left:${pos(46)[0] > 27 ? 13 : 41}rem;top:${TOP + 3 * STEP}rem;width:15rem;height:15rem;background-image:${bg(W.lm)}`; inner.appendChild(lm);
  // nodes
  const cur = Math.min(299, S.best);
  for (let i = 0; i < 50; i++) {
    const n = n0 + i + 1, [x, y] = pos(i);
    const st = S.stars[n] || 0, unlocked = n <= S.best + 1, isCur = n === S.best + 1, boss = n % 10 === 0;
    const nd = h('div', 'node' + (boss ? ' boss' : '')); nd.style.left = x + 'rem'; nd.style.top = y + 'rem';
    if (isCur) { nd.style.width = nd.style.height = '9.4rem'; }
    nd.innerHTML = `<div class="bg" style="background-image:${bg(!unlocked ? 'lvl_lock' : isCur ? 'lvl_cur' : 'lvl_open')}"></div>${unlocked ? `<span class="num"${isCur ? ' style="font-size:3rem"' : ''}>${n}</span>` : ''}`;
    if (boss && unlocked) nd.innerHTML += `<span class="crown">★ ${getLang() === 'tr' ? 'PATRON' : 'BOSS'}</span>`;
    if (unlocked && !isCur && st) nd.innerHTML += `<div class="stars">${[0, 1, 2].map(k => `<i style="background-image:${bg(k < st ? 'star' : 'star_off')}"></i>`).join('')}</div>`;
    if (unlocked) nd.onclick = () => { sfx('button'); app.startLevel(n); };
    if (STAGES[n] && !S.m3[n]) nd.innerHTML += `<i class="icon" style="position:absolute;right:-1.6rem;top:-1.2rem;width:4rem;height:4rem;background-image:${bg('m_red')}"></i>`;
    if (isCur) { nd.classList.add('pulse'); nd._cur = true; }
    inner.appendChild(nd);
    if (isCur) {
      const m = h('div', 'deco bob'); m.style.cssText = `left:${x + (x > 27 ? -10 : 10)}rem;top:${y - 4}rem;width:9rem;height:9rem;background-image:${bg('face5')};z-index:3`; inner.appendChild(m);
    }
  }
  // world locked overlay
  if (S.best < n0) {
    const lk = h('div', '', `<div class="card" style="position:absolute;left:50%;top:45%;transform:translate(-50%,-50%);padding:2rem 3rem;text-align:center;font-size:1.8rem;z-index:25">${icon('lvl_lock', 6)}<br>${t('opens_at', n0 + 1)}</div>`);
    layer.appendChild(lk);
  }
  // scroll to current
  requestAnimationFrame(() => {
    const ci = Math.max(0, Math.min(49, cur - n0)); const [, y] = pos(ci);
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    map.scrollTop = y * rem - map.clientHeight * 0.55;
  });
  // top bar & banner
  const tb = topBar(app); layer.appendChild(tb); layer._tb = tb;
  const ban = h('div', 'banner', `${getLang() === 'tr' ? 'DÜNYA' : 'WORLD'} ${w + 1} · ${t(W.key)} ▾`); ban.style.top = 'calc(env(safe-area-inset-top) + 5.6rem)';
  ban.onclick = () => { sfx('button'); app.openWorlds(); }; layer.appendChild(ban);
  // side buttons
  const side = (key, inner, label, pos, onClick, badge) => {
    const s = h('div', 'side', `<div class="ic" style="background-image:${bg('lvl_open')}">${inner}${badge ? `<span class="badge">${badge}</span>` : ''}</div><span class="ot thin">${label}</span>`);
    s.style.cssText = pos; s.onclick = () => { sfx('button'); onClick(); }; layer.appendChild(s); return s;
  };
  const T0 = 'calc(env(safe-area-inset-top) + 11rem)';
  side('daily', `<i style="background-image:${bg('coin')}"></i>`, t('daily'), `left:1rem;top:${T0}`, () => app.dailyModal(), dailyAvailable() ? '!' : '');
  side('pass', `<i style="background-image:${bg('ps_pticket')};width:4.8rem"></i>`, getLang() === 'tr' ? 'BİLET' : 'PASS', `left:1rem;top:calc(${T0} + 9rem)`, () => app.openPass(), passClaimable() ? '!' : '');
  side('passport', `<i style="background-image:${bg('passport')}"></i>`, t('passport'), `left:1rem;top:calc(${T0} + 18rem)`, () => app.openPassport());
  side('quests', `<i style="background-image:${bg('ic_quests')}"></i>`, t('quests'), `left:1rem;top:calc(${T0} + 27rem)`, () => app.questsModal(), questsReady() || '');
  const gs = side('gold', `<i style="background-image:${bg('t_gold_l')};width:5rem;height:2rem"></i>`, goldActive() ? `<span class="timer gt">${fmtTime(S.goldUntil - Date.now())}</span>` : (getLang() === 'tr' ? 'ALTIN TREN' : 'GOLD TRAIN'), `right:1rem;top:${T0}`, () => app.goldModal());
  if (goldActive()) { const iv = setInterval(() => { const e = gs.querySelector('.gt'); if (!e || !goldActive()) return clearInterval(iv); e.textContent = fmtTime(S.goldUntil - Date.now()); }, 1000); }
  if (!S.starterBought) side('starter', `<i style="background-image:${bg('t_tr_l')};width:5rem;height:2rem"></i>`, getLang() === 'tr' ? 'PAKET' : 'OFFER', `right:1rem;top:calc(${T0} + 9rem)`, () => app.openShop(), '%');
  side('league', `<i style="background-image:${bg('lg_' + TIERS[S.league.tier])}"></i>`, t('league'), `right:1rem;top:calc(${T0} + ${S.starterBought ? 9 : 18}rem)`, () => app.openLeague());
  if (S.best >= EXPRESS_FROM) side('express', `<i style="background-image:${bg('ic_express')};width:4.6rem;height:4.6rem"></i>`, expressOpen() ? t('express') : `<span style="opacity:.75">${t('express')}</span>`, `right:1rem;top:calc(${T0} + ${S.starterBought ? 18 : 27}rem)`, () => app.expressModal(), expressOpen() && (S.express.done || []).length < EXPRESS_N ? '!' : '');
  // nav
  const nav = h('div', 'nav');
  const item = (lbl, inner, onClick, badge) => { const it = h('div', 'it', `<div class="ic" style="background-image:${bg('lvl_open')}">${inner}${badge ? `<span class="badge">${badge}</span>` : ''}</div><span class="ot thin">${lbl}</span>`); it.onclick = () => { sfx('button'); onClick(); }; return it; };
  nav.appendChild(item(t('shop'), `<i style="background-image:${bg('coin')}"></i>`, () => app.openShop()));
  const canUp = UPGRADES.some(u => { const pr = upgradePrice(u.id); return pr && S.coins >= pr; });
  nav.appendChild(item(t('workshop'), `<i style="background-image:${bg('ic_tools')}"></i>`, () => app.openWorkshop(), canUp ? '!' : ''));
  const nextN = Math.min(300, S.best + 1);
  const play = button('green', t('play'), () => app.startLevel(nextN), { w: 17, h: 7, size: 3, sub: t('levelN', nextN) });
  play.classList.add('pulse'); nav.appendChild(play);
  const ap = achPending();
  nav.appendChild(item(t('rewards'), `<i style="background-image:${bg('star')}"></i>`, () => app.openAch(), ap || ''));
  nav.appendChild(item(t('settings'), `<i style="background-image:${bg('btn_gear')};width:5rem;height:5rem"></i>`, () => app.settingsModal()));
  layer.appendChild(nav);
  return layer;
}
function passClaimable() {
  passSync(); const tier = passTier();
  for (let i = 1; i <= tier; i++) { if (!S.pass.claimedF.includes(i)) return true; if (S.pass.premium && !S.pass.claimedP.includes(i)) return true; }
  return false;
}

// ---------------- generic full screen ----------------
export function screenShell(app, title, opts = {}) {
  const sc = h('div', 'screen'); sc.style.backgroundImage = bg('mapbg');
  sc.appendChild(h('div', 'dim'));
  const tb = topBar(app); sc.appendChild(tb); sc._tb = tb;
  const head = h('div', 'ot red', title, `position:absolute;left:0;right:0;top:calc(env(safe-area-inset-top) + 6.2rem);text-align:center;font-size:3.2rem;z-index:2`);
  sc.appendChild(head);
  const body = h('div', 'scroll', '', `top:calc(env(safe-area-inset-top) + 10.8rem);bottom:calc(env(safe-area-inset-bottom) + ${opts.bottom || 1}rem);padding:0 2.4rem 2rem`);
  sc.appendChild(body); sc._body = body;
  const cl = closeBtn(() => app.closeScreen(sc), 'right:1.4rem;top:calc(env(safe-area-inset-top) + 5.8rem)'); sc.appendChild(cl);
  return sc;
}

// ---------------- WORLDS ----------------
export function worldsScreen(app) {
  const sc = screenShell(app, t('worlds')); const b = sc._body;
  b.innerHTML = `<div class="ot thin cream" style="text-align:center;font-size:1.4rem;margin-bottom:1.4rem">${t('worlds_sub')}</div>`;
  const g = h('div', 'grid2'); b.appendChild(g);
  WORLDS.forEach((W, i) => {
    const n0 = i * 50, done = S.best >= n0 + 50, now = S.best >= n0 && !done, lock = S.best < n0;
    const stars = Object.entries(S.stars).filter(([k]) => k > n0 && k <= n0 + 50).reduce((a, [, v]) => a + v, 0);
    const c = h('div', 'card' + (now ? ' hi' : ''), '', 'height:21.4rem;overflow:visible;cursor:pointer');
    c.innerHTML = `<div style="position:absolute;left:.6rem;right:.6rem;top:.6rem;height:14rem;border-radius:1.2rem;background:linear-gradient(${lock ? '#8f8a80' : '#bfe3f5'},#f6e7c8)"></div>
      <div style="position:absolute;left:50%;top:7.6rem;transform:translate(-50%,-50%);width:14rem;height:13rem;background:${bg(W.lm)} center/contain no-repeat;${lock ? 'filter:grayscale(.8) brightness(.7)' : ''}"></div>
      ${lock ? `<div style="position:absolute;left:50%;top:7.6rem;transform:translate(-50%,-50%);width:5rem;height:5rem;background:${bg('lvl_lock')} center/contain no-repeat"></div>` : ''}
      ${done ? `<div style="position:absolute;right:.6rem;top:.6rem;width:6rem;height:6rem;transform:rotate(-14deg);background:${bg(W.stamp)} center/contain no-repeat"></div>` : ''}
      ${now ? `<div style="position:absolute;right:.8rem;top:-.8rem;background:#2e9e45;border-radius:1.2rem;padding:.3rem .9rem;color:#fff;font-size:1rem">${t('here')}</div>` : ''}
      <div style="position:absolute;left:2rem;right:2rem;top:13.6rem;height:3rem;border-radius:1rem;background:${lock ? '#5a5048' : '#7a1f14'};border:.2rem solid #d9a75a;display:flex;align-items:center;justify-content:center;color:#ffe9a8;font-size:${t(W.key).length > 10 ? 1.3 : 1.5}rem;font-weight:900">${t(W.key)}</div>
      <div style="position:absolute;left:0;right:0;top:17.4rem;text-align:center;font-size:1.2rem;color:#6a4a2a">${t('ws_' + W.id)}</div>
      <div style="position:absolute;left:0;right:0;top:19.1rem;text-align:center;font-size:1.15rem;color:${lock ? '#8a6a4a' : '#4a2a14'}">${lock ? t('opens_at', n0 + 1) : `★ ${stars}/150`}</div>`;
    c.onclick = () => { sfx('button'); app.viewWorld = i; app.closeScreen(sc); app.showHome(); };
    g.appendChild(c);
  });
  return sc;
}

// ---------------- SHOP ----------------
export function shopScreen(app) {
  const sc = screenShell(app, t('shop')); const b = sc._body;
  const P = id => PRODUCTS.find(p => p.id === id);
  if (!S.starterBought) {
    const c = h('div', 'card hi', '', 'height:19rem;margin-bottom:1.4rem;overflow:hidden');
    c.innerHTML = `<div style="height:4rem;background:#c0392b;display:flex;align-items:center;justify-content:center" class="ot red"><span style="font-size:1.9rem">${t('starter')}</span></div>
      <div style="position:absolute;left:2rem;top:5rem;width:24rem;height:6rem;background:${bg('t_tr_l')} left center/contain no-repeat"></div>
      <div style="position:absolute;right:3rem;top:5.6rem;width:7rem;height:7rem;border-radius:3.5rem;background:#e2271d;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:1.7rem;font-weight:900">${t('one_time')}<small style="font-size:.95rem">${t('one_time2')}</small></div>
      <div style="position:absolute;left:2rem;top:12.6rem;font-size:1.9rem" class="row">${icon('coin', 3.4)}&nbsp;3.000 &nbsp;${icon('heart', 3)}&nbsp;<span style="font-size:1.25rem">${t('inf3h')}</span></div>
      <div style="position:absolute;left:2rem;top:15.8rem;font-size:1.25rem;color:#7a1f14">+ ${t('skin_redexp')}</div>`;
    const pb = button('green', priceOf('railbo_starter'), () => app.purchase('railbo_starter'), { w: 15, h: 4.2, size: 1.7, style: 'position:absolute;right:2rem;bottom:1.4rem' });
    c.appendChild(pb); b.appendChild(c);
  }
  const g = h('div', 'grid2'); b.appendChild(g);
  [['railbo_coins_600', 1], ['railbo_coins_1800', 2], ['railbo_coins_4000', 3], ['railbo_coins_9000', 4]].forEach(([id, n], i) => {
    const p = P(id); const c = h('div', 'card' + (i === 3 ? ' hi' : ''), '', 'height:16.4rem');
    let coins = ''; for (let j = 0; j < n; j++) coins += `<i class="icon" style="position:absolute;left:calc(50% + ${(j - (n - 1) / 2) * 2.6}rem);top:${4.2 - (j % 2) * .8}rem;transform:translate(-50%,-50%);width:5.4rem;height:5.4rem;background-image:${bg('coin')}"></i>`;
    c.innerHTML = coins + `<div style="position:absolute;left:0;right:0;top:8.2rem;text-align:center;font-size:2.4rem;font-weight:900">${fmt(p.coins)}</div>` +
      (p.tag ? `<div style="position:absolute;right:.8rem;top:.8rem;background:${p.tag === 'best' ? '#e2271d' : '#2e9e45'};color:#fff;border-radius:1.1rem;padding:.3rem .8rem;font-size:1.2rem">${p.tag === 'best' ? t('best') : p.tag}</div>` : '');
    c.appendChild(button('green', priceOf(id), () => app.purchase(id), { w: 16, h: 4.2, size: 1.6, style: 'position:absolute;left:50%;bottom:1rem;margin-left:-8rem' }));
    g.appendChild(c);
  });
  const row = (inner, btnEl, cls = '') => { const c = h('div', 'card ' + cls, inner, 'height:6.6rem;margin-top:1.2rem;display:flex;align-items:center;padding:0 1.4rem;font-size:1.65rem'); btnEl.style.marginLeft = 'auto'; c.appendChild(btnEl); b.appendChild(c); return c; };
  row(`${icon('t_gold_l', 6, 'height:2.6rem')}&nbsp;<span>${t('gold_train')}<br><small style="font-size:1.1rem;color:#7a4d06">${t('gold_train_sub')}</small></span>`, button('yellow', priceOf('railbo_gold_1d'), () => app.purchase('railbo_gold_1d'), { w: 13, h: 4.2, size: 1.5 }));
  row(`${icon('heart', 3.6)}&nbsp;<span>${t('inf_hearts')}<br><small style="font-size:1.1rem;color:#7a4d06">3 ${getLang() === 'tr' ? 'saat' : 'hours'}</small></span>`, button('green', priceOf('railbo_hearts_3h'), () => app.purchase('railbo_hearts_3h'), { w: 13, h: 4.2, size: 1.5 }));
  row(`${icon('noads', 3.8)}&nbsp;<span>${t('remove_ads')}</span>`, S.noAds ? h('div', '', `<b style="color:#2e9e45">${t('bought')}</b>`) : button('yellow', priceOf('railbo_noads'), () => app.purchase('railbo_noads'), { w: 13, h: 4.2, size: 1.5 }));
  row(`${icon('coin', 3.6)}&nbsp;<span>${t('free_coins')}</span>`, button('green', t('watch'), () => app.freeCoins(), { w: 13, h: 4.2, size: 1.6, play: true }));
  const rs = h('div', '', t('restore'), 'text-align:center;margin-top:1.8rem;color:#ffe9a8;text-decoration:underline;font-size:1.4rem;cursor:pointer');
  rs.onclick = async () => { await restore(); toast('✓'); }; b.appendChild(rs);
  return sc;
}

// ---------------- COLLECTION ----------------
export function collectionScreen(app) {
  const sc = screenShell(app, t('coll_title')); const b = sc._body;
  const g = h('div', 'grid2'); b.appendChild(g);
  const W = WORLDS[app.viewWorld];
  for (const sk of SKINS) {
    const own = S.skins.includes(sk.id), eq = S.skin === sk.id;
    const spr = sk.id === 'theme' ? W.train : sk.id === 'classic' ? 't_red' : sk.sprite;
    const c = h('div', 'card' + (eq ? ' hi' : ''), '', 'height:15rem');
    c.innerHTML = `<div style="position:absolute;left:1.2rem;right:1.2rem;top:2rem;height:4rem;background:${bg(spr + '_l')} left center/contain no-repeat${own ? '' : ';filter:brightness(.35)'}"></div>
      ${sk.id === 'classic' ? `<div style="position:absolute;left:1.4rem;top:6.4rem;display:flex;gap:.4rem">${['red', 'blue', 'green', 'yellow', 'purple', 'orange'].map(c2 => `<i style="width:1.4rem;height:1.4rem;border-radius:.7rem;background:${{ red: '#e0392b', blue: '#2f6fd6', green: '#2ea14a', yellow: '#f2b51f', purple: '#8e44ad', orange: '#f07f16' }[c2]};display:block"></i>`).join('')}</div>` : ''}
      <div style="position:absolute;left:0;right:0;top:7.8rem;text-align:center;font-size:1.6rem">${t(sk.key)}</div>`;
    let btn;
    if (eq) btn = h('div', '', `<b style="color:#2e9e45">✓ ${t('equipped')}</b>`, 'position:absolute;left:0;right:0;bottom:1.6rem;text-align:center;font-size:1.5rem');
    else if (own) btn = button('green', t('equip'), () => { S.skin = sk.id; save(); app.refreshScreen(sc, collectionScreen); }, { w: 14, h: 4, size: 1.6, style: 'position:absolute;left:50%;margin-left:-7rem;bottom:1rem' });
    else if (sk.price > 0) btn = button('yellow', `${fmt(sk.price)}`, () => { if (spend(sk.price)) { ownSkin(sk.id); S.skin = sk.id; save(); sfx('coin'); app.refreshScreen(sc, collectionScreen); } else toast(t('not_enough')); }, { w: 14, h: 4, size: 1.6, icon: 'coin', style: 'position:absolute;left:50%;margin-left:-7rem;bottom:1rem' });
    else btn = h('div', '', `${icon('lvl_lock', 2)} ${t(sk.how)}`, 'position:absolute;left:0;right:0;bottom:1.6rem;text-align:center;font-size:1.25rem;color:#8a6a4a');
    c.appendChild(btn); g.appendChild(c);
  }
  return sc;
}

// ---------------- ACHIEVEMENTS ----------------
export function achScreen(app) {
  const sc = screenShell(app, t('ach_title')); const b = sc._body;
  for (const a of ACH) {
    const [v, n] = a.prog(S), done = a.need(S), cl = !!S.ach[a.id];
    const c = h('div', 'card' + (done && !cl ? ' hi' : ''), '', 'height:7.4rem;margin-bottom:1rem;display:flex;align-items:center;padding:0 1.4rem');
    c.innerHTML = `<div style="flex:1"><div style="font-size:1.6rem">${getLang() === 'tr' ? a.tr : a.en}</div>
      <div class="progress" style="margin-top:.7rem;width:90%"><b style="width:${Math.min(100, v / n * 100)}%"></b></div>
      <div style="font-size:1.1rem;margin-top:.3rem;color:#8a6a4a">${fmt(Math.min(v, n))}/${fmt(n)}</div></div>`;
    if (cl) c.appendChild(h('div', '', `${icon('check', 3.4)}`));
    else if (done) c.appendChild(button('green', `+${a.c}`, () => { const got = claimAch(a.id); if (got) { sfx('coin'); toast(`+${got} ${t('coins')}`); app.refreshScreen(sc, achScreen); } }, { w: 12, h: 4, size: 1.7, icon: 'coin' }));
    else c.appendChild(h('div', '', `${icon('coin', 2.4)} ${a.c}`, 'font-size:1.5rem;color:#8a6a4a'));
    b.appendChild(c);
  }
  return sc;
}

// ---------------- LEAGUE ----------------
export function leagueScreen(app) {
  const sc = screenShell(app, t('league_title')); const b = sc._body;
  const tier = S.league.tier;
  const top = h('div', 'row', '', 'justify-content:space-around;margin-bottom:.6rem');
  TIERS.forEach((tr, i) => {
    top.innerHTML += `<div style="text-align:center;opacity:${i <= tier ? 1 : .5}"><div class="icon" style="width:${i === tier ? 7.4 : 5.4}rem;height:${i === tier ? 7.4 : 5.4}rem;background-image:${bg('lg_' + tr)}"></div><div class="ot thin ${i === tier ? 'gold' : ''}" style="font-size:${i === tier ? 1.4 : 1.15}rem">${t('lg_' + tr)}</div></div>`;
  });
  b.appendChild(top);
  b.appendChild(h('div', 'ot thin', t('league_left', fmtDur(weekMsLeft())), 'text-align:center;font-size:1.4rem;margin-bottom:1rem'));
  b.appendChild(h('div', 'cream', t('league_rivals'), 'font-size:1.2rem;margin:0 0 .5rem .4rem'));
  const pal = ['#e07a5f', '#3d85c6', '#6aa84f', '#c27ba0', '#f1c232', '#8e7cc3', '#45818e', '#e69138', '#a64d79'];
  standings().forEach((p, i) => {
    const r = h('div', 'lbrow' + (p.me ? ' me' : i < 3 ? ' up' : i >= 8 ? ' down' : ''));
    r.innerHTML = `<b style="width:2.4rem;font-size:1.7rem">${i + 1}</b>${p.me ? icon('passport', 2.6, 'margin:0 1rem 0 .8rem') : `<span class="av" style="background:${pal[p.color % 9]}">${p.name[0]}</span>`}
      <span style="flex:1">${p.me ? t('you') : p.name}</span>${i < 3 ? icon(i === 0 ? 'ps_chest_open' : 'ps_chest', 3) : ''}&nbsp;${icon('star', 2)}<b style="width:4.4rem;text-align:right">${p.score}</b>`;
    b.appendChild(r);
  });
  b.appendChild(h('div', 'ot thin cream', t('league_rule'), 'text-align:center;font-size:1.25rem;margin:1rem 0'));
  const pb = button('green', t('play_stars'), () => { app.closeScreen(sc); app.startLevel(Math.min(300, S.best + 1)); }, { w: 28, h: 5, size: 1.8 });
  const wrap = h('div', '', '', 'text-align:center'); wrap.appendChild(pb); b.appendChild(wrap);
  return sc;
}

// ---------------- PASS ----------------
const rewardHtml = (r, size = 1) => {
  if (r.c) return `${icon('coin', 4 * size)}<b style="font-size:${1.6 * size}rem;margin-left:.6rem">${fmt(r.c)}</b>`;
  if (r.chest) return icon(r.chest === 2 ? 'ps_chest_open' : 'ps_chest', 5.4 * size);
  if (r.inf) return `${icon('heart', 3.6 * size)}<b style="font-size:${1.3 * size}rem;margin-left:.4rem">∞ 1${getLang() === 'tr' ? 's' : 'h'}</b>`;
  if (r.gold) return `${icon('t_gold_l', 7 * size, 'height:2.6rem')}<b style="font-size:${1.2 * size}rem">${r.gold}${getLang() === 'tr' ? 's' : 'h'}</b>`;
  if (r.skin) { const sk = SKINS.find(s => s.id === r.skin); return `<span style="display:flex;flex-direction:column;align-items:center">${icon(sk.sprite + '_l', 8, 'height:2.4rem')}<small style="font-size:1rem;color:#7a1f14">${t(sk.key)}</small></span>`; }
  return '';
};
export function passScreen(app) {
  passSync();
  const sc = screenShell(app, t('pass'), { bottom: 9 }); const b = sc._body;
  const tier = passTier(), xp = S.pass.xp % PASS_PTS;
  const hd = h('div', 'card', '', 'background:#3b2210;border-color:#d9a75a;padding:1.2rem;margin-bottom:1.4rem;text-align:center');
  hd.innerHTML = `<div class="ot thin cream" style="font-size:1.35rem">${t('pass_sub', season(), seasonDaysLeft())}</div>
    <div class="progress" style="height:2rem;margin:.8rem 2rem;border-radius:1rem"><b style="width:${tier >= PASS_TIERS ? 100 : xp / PASS_PTS * 100}%"></b></div>
    <div class="ot thin" style="font-size:1.2rem">${t('pass_tier', Math.min(tier + 1, PASS_TIERS), tier >= PASS_TIERS ? PASS_PTS : xp, PASS_PTS)}</div>
    <div style="font-size:1.1rem;color:#cdb894;margin-top:.4rem">${t('pass_hint')}</div>`;
  b.appendChild(hd);
  b.appendChild(h('div', 'row', `<div class="ot thin" style="flex:1;text-align:center;font-size:1.6rem">${t('free')}</div><div style="width:6rem"></div><div style="flex:1;text-align:center"><span class="icon" style="width:11rem;height:4.4rem;background-image:${bg('ps_pticket')};display:inline-flex;align-items:center;justify-content:center;color:#7a4d06;font-size:1.4rem">${t('premium')}</span></div>`, 'margin-bottom:.6rem'));
  for (let i = 1; i <= PASS_TIERS; i++) {
    const [f, p] = PASS_REWARDS[i - 1], got = i <= tier;
    const row = h('div', 'row', '', 'margin-bottom:1rem;align-items:stretch');
    const cell = (r, prem) => {
      const claimed = (prem ? S.pass.claimedP : S.pass.claimedF).includes(i), locked = prem && !S.pass.premium;
      const c = h('div', 'card' + (got && !claimed && !locked ? ' hi' : ''), rewardHtml(r), 'flex:1;height:8.4rem;display:flex;align-items:center;justify-content:center;cursor:pointer');
      if (claimed) c.innerHTML += `<i class="icon" style="position:absolute;right:.4rem;top:.4rem;width:2.6rem;height:2.6rem;background-image:${bg('check')}"></i>`;
      else if (locked) c.innerHTML += `<i class="icon" style="position:absolute;right:.4rem;top:.4rem;width:2.6rem;height:2.6rem;background-image:${bg('lvl_lock')}"></i>`;
      if (got && !claimed && !locked) c.onclick = () => { app.claimPass(i, prem, r); app.refreshScreen(sc, passScreen); };
      return c;
    };
    row.appendChild(cell(f, false));
    row.appendChild(h('div', '', `<div style="width:3.6rem;height:3.6rem;border-radius:1.8rem;background:${got ? '#5cc04a' : '#6a5a48'};border:.3rem solid #ffe9a8;color:#fff;display:flex;align-items:center;justify-content:center;font-size:1.6rem;font-weight:900">${i}</div>`,
      `width:6rem;display:flex;align-items:center;justify-content:center;background:${bg('ps_rail')} center/3.6rem 100% repeat-y`));
    row.appendChild(cell(p, true));
    b.appendChild(row);
  }
  if (!S.pass.premium) {
    const bb = h('div', '', '', 'position:absolute;left:0;right:0;bottom:calc(env(safe-area-inset-bottom) + 1rem);text-align:center;z-index:3');
    bb.appendChild(button('yellow', t('pass_buy', priceOf('railbo_pass')), () => app.purchase('railbo_pass'), { w: 38, sub: t('pass_buy_sub'), size: 1.9 }));
    sc.appendChild(bb);
  }
  return sc;
}

// ---------------- PASSPORT ----------------
export function passportScreen(app) {
  const sc = screenShell(app, t('passport')); const b = sc._body;
  b.innerHTML = `<div style="text-align:center">${icon('passport', 9)}<div class="ot thin cream" style="font-size:1.5rem">${t('passport_sub', S.stamps.length)}</div></div>`;
  const book = h('div', '', '', `position:relative;width:48rem;height:33rem;margin:1rem auto;background:${bg('passport_open')} center/contain no-repeat`);
  WORLDS.forEach((W, i) => {
    const col = Math.floor(i / 3), row = i % 3, x = 12 + col * 24 + (row === 1 ? 2.2 : -1.2), y = 5.6 + row * 10;
    const has = S.stamps.includes(i);
    book.innerHTML += has ? `<div style="position:absolute;left:${x}rem;top:${y}rem;width:7.6rem;height:7.6rem;transform:translate(-50%,-50%) rotate(${(i * 37 % 40) - 20}deg);background:${bg(W.stamp)} center/contain no-repeat;opacity:.92"></div><div style="position:absolute;left:${x}rem;top:${y + 4.6}rem;transform:translateX(-50%);font-size:1.15rem;color:#7a5a3a;white-space:nowrap">${t(W.key)}</div>`
      : `<div style="position:absolute;left:${x}rem;top:${y}rem;width:6.6rem;height:6.6rem;transform:translate(-50%,-50%);border:.2rem dashed #b59a74;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:3rem;color:#cdb894">?</div><div style="position:absolute;left:${x}rem;top:${y + 4.6}rem;transform:translateX(-50%);font-size:1.15rem;color:#b59a74;white-space:nowrap">${t(W.key)}</div>`;
  });
  b.appendChild(book);
  const rc = h('div', 'card hi', '', 'height:9.6rem;display:flex;align-items:center;padding:0 1.6rem;margin-top:1rem');
  rc.innerHTML = `${icon('t_gold_l', 11, 'height:4rem')}<div style="flex:1;text-align:center"><div style="color:#7a1f14;font-size:1.6rem">${t('passport_reward')}</div><div style="font-size:1.3rem;margin:.3rem 0">${t('passport_reward_d')}</div><div class="progress" style="margin:0 2rem"><b style="width:${S.stamps.length / 6 * 100}%;background:#f2b632"></b></div></div>`;
  if (S.stamps.length >= 6 && !S.passportClaimed) rc.appendChild(button('green', t('claim'), () => { S.passportClaimed = true; ownSkin('goldexp'); addCoins(5000); sfx('win'); app.refreshScreen(sc, passportScreen); }, { w: 10, h: 4, size: 1.6 }));
  b.appendChild(rc);
  return sc;
}

// ---------------- SETTINGS ----------------
export function settingsModal(app) {
  return modal(close => {
    const p = panel('panel_win', 46, 52);
    p.appendChild(h('div', 'mtitle ot red', t('settings'), `top:-${p._top - 1.4}rem`));
    p.appendChild(closeBtn(close, 'right:-.6rem;top:-' + (p._top - 1) + 'rem'));
    const body = h('div', '', '', 'padding:1rem 3.4rem 0');
    const tog = (label, key, after) => {
      const r = h('div', 'row', `<span style="flex:1;font-size:1.9rem;color:#ffe9a8" class="ot thin">${label}</span>`, 'height:5.6rem');
      const sw = h('div', 'switch' + (S.settings[key] ? ' on' : ''), '<b></b>');
      sw.onclick = () => { S.settings[key] = !S.settings[key]; sw.classList.toggle('on', S.settings[key]); save(); sfx('button'); after && after(); };
      r.appendChild(sw); body.appendChild(r);
    };
    tog(t('sound'), 'sound'); tog(t('music'), 'music', musicUpdate); tog(t('vibration'), 'vib'); tog(t('notifications'), 'notif', () => app.scheduleNotifs());
    const lr = h('div', 'row', `<span style="flex:1;font-size:1.9rem;color:#ffe9a8" class="ot thin">${t('language')}</span>`, 'height:5.6rem');
    ['tr', 'en'].forEach(l => { const bb = button(getLang() === l ? 'green' : 'yellow', l.toUpperCase(), () => { S.settings.lang = l; setLang(l); save(); close(); app.showHome(); }, { w: 8, h: 4, size: 1.6 }); bb.style.marginLeft = '1rem'; lr.appendChild(bb); });
    body.appendChild(lr);
    const pr = h('div', '', t('privacy'), 'text-align:center;margin-top:1.6rem;color:#ffe9a8;text-decoration:underline;font-size:1.4rem;cursor:pointer');
    pr.onclick = () => openUrl(PRIVACY_URL); body.appendChild(pr);
    body.appendChild(h('div', '', t('credits', VERSION), 'text-align:center;margin-top:1rem;color:#cdb894;font-size:1.2rem'));
    p.appendChild(body); return p;
  }, { dismiss: true });
}

// ---------------- loading / facts ----------------
export function factFor(world) { const list = FACTS[WORLDS[world].id]; const f = list[Math.floor(Math.random() * list.length)]; return getLang() === 'tr' ? f[0] : f[1]; }
export function loadingScreen(world, withLogo = true) {
  const W = WORLDS[world];
  const sc = h('div', 'screen loading'); sc.style.background = 'linear-gradient(#f9e6d3,#e8d2b0)'; sc.style.zIndex = 80;
  sc.innerHTML = `${withLogo ? `<div class="icon" style="position:absolute;left:50%;top:calc(env(safe-area-inset-top) + 3rem);transform:translateX(-50%);width:30rem;height:12rem;background-image:${bg('logo')}"></div>` : ''}
    <div class="icon" style="position:absolute;left:50%;top:38%;transform:translate(-50%,-50%);width:36rem;height:30rem;background-image:${bg(W.lm)}"></div>
    <div class="ot red" style="position:absolute;left:0;right:0;top:56%;text-align:center;font-size:3rem">${t(W.key)}</div>
    <div class="card hi" style="position:absolute;left:4rem;right:4rem;top:62%;padding:2.6rem 2rem 2rem;text-align:center;font-size:1.75rem;line-height:1.35">
      <div style="position:absolute;left:50%;top:-1.6rem;transform:translateX(-50%);background:#c0392b;border-radius:1.5rem;padding:.4rem 2rem;white-space:nowrap" class="ot red"><span style="font-size:1.6rem">${t('didyouknow')}</span></div>${factFor(world)}</div>
    <div style="position:absolute;left:6rem;right:6rem;bottom:calc(env(safe-area-inset-bottom) + 7rem)"><div class="bar"><b></b></div><div style="text-align:center;margin-top:.8rem;font-size:1.5rem">${t('loading')}</div></div>`;
  sc._set = v => { const b = sc.querySelector('.bar b'); if (b) b.style.width = Math.round(v * 100) + '%'; };
  return sc;
}

// ---------------- shared list row ----------------
function listRow(ic, title, desc, right, extra = '') {
  const c = h('div', 'card', `<i class="icon" style="width:5.6rem;height:5.6rem;flex:none;background-image:${bg(ic)}"></i>
    <div style="flex:1;margin-left:1.2rem;min-width:0"><div style="font-size:1.75rem">${title}</div><div style="font-size:1.2rem;color:#7a5530;margin-top:.3rem;line-height:1.25">${desc}</div>${extra}</div>`,
    'display:flex;align-items:center;padding:1rem 1.2rem;margin-bottom:1rem;min-height:8rem');
  if (right) { right.style.marginLeft = '1rem'; right.style.flex = 'none'; c.appendChild(right); }
  return c;
}
const dots = (l, n) => `<div style="display:flex;gap:.4rem;margin-top:.5rem">${[...Array(n)].map((_, i) => `<i style="display:block;width:1.8rem;height:.9rem;border-radius:.45rem;background:${i < l ? '#2ea14a' : '#c8a878'}"></i>`).join('')}</div>`;

// ---------------- BOOSTERS (before a level) ----------------
export function boostModal(app, lv, go) {
  const sel = {};
  const adToday = () => S.ads.binocDay === today();
  modal(close => {
    const p = panel('panel_win', 48, 50);
    p.appendChild(h('div', 'mtitle ot red', t('levelN', lv.n).toUpperCase(), `top:-${p._top - 1.4}rem;font-size:3rem`));
    p.appendChild(closeBtn(close, `right:-.6rem;top:-${p._top - 1}rem`));
    p.appendChild(h('div', 'ot thin cream', t('boosts'), 'text-align:center;font-size:1.9rem;margin:-.6rem 0 1rem'));
    const list = h('div', '', '', 'padding:0 2.2rem'); p.appendChild(list);
    const tot = h('div', 'ot thin cream', '', 'text-align:center;font-size:1.5rem;margin:.4rem 0 .8rem');
    const updTot = () => { const sum = BOOSTS.filter(b => sel[b.id]).reduce((a, b) => a + b.price, 0); tot.innerHTML = sum ? `${t('total')}: ${icon('coin', 2)} ${fmt(sum)}` : t('boost_none'); return sum; };
    for (const bo of BOOSTS) {
      if (bo.only && !bo.only(lv)) continue;
      let right;
      if (bo.id === 'binoc' && S.binoc > 0) right = h('div', '', `<b style="color:#2e9e45;font-size:1.4rem">✓ ${t('binoc_left', S.binoc)}</b>`, 'width:12rem;text-align:center');
      else {
        right = h('div', '', '', 'display:flex;flex-direction:column;gap:.5rem;align-items:center');
        const pb = button('yellow', fmt(bo.price), () => { sel[bo.id] = !sel[bo.id]; row.classList.toggle('hi', !!sel[bo.id]); updTot(); }, { w: 11, h: 4, size: 1.6, icon: 'coin' });
        right.appendChild(pb);
        if (bo.id === 'binoc' && !adToday()) right.appendChild(button('green', t('binoc_ad'), async () => {
          const ok = await showRewarded(); if (!ok) { toast(t('ad_fail')); return; }
          S.ads.binocDay = today(); S.binoc += BINOC_LEVELS; save(); close(); boostModal(app, lv, go);
        }, { w: 11, h: 3.6, size: 1.05, play: true }));
      }
      const row = listRow(bo.icon, t('b_' + bo.id), t('b_' + bo.id + '_d'), right);
      list.appendChild(row);
    }
    p.appendChild(tot); updTot();
    const w = h('div', '', '', 'text-align:center');
    w.appendChild(button('green', t('play'), () => {
      const sum = updTot();
      if (sum && !spend(sum)) { toast(t('not_enough')); return; }
      if (sum) sfx('coin');
      if (sel.binoc) { S.binoc += BINOC_LEVELS; save(); }
      close(); go({ slow: !!sel.slow, taps: !!sel.taps, shield: !!sel.shield, deice: !!sel.deice, binoc: !!sel.binoc });
    }, { w: 22, h: 6, size: 2.6 }));
    p.appendChild(w);
    return p;
  }, { dismiss: true });
}

// ---------------- BINOCULARS (tap on a hidden departure) ----------------
export function peekModal(app, done) {
  modal(close => {
    const fin = ok => { close(); done(ok); };
    const p = panel('panel_win', 44, 34);
    p.appendChild(h('div', 'mtitle ot red', t('b_binoc'), `top:-${p._top - 1.4}rem`));
    p.appendChild(h('div', '', icon('ic_binoc', 9), 'text-align:center'));
    p.appendChild(h('div', 'ot thin cream', `${t('hidden_trains')}<br><small style="font-size:1.4rem">${t('hidden_sub')}</small>`, 'text-align:center;font-size:1.8rem;margin:.6rem 2rem 1.2rem'));
    const b = h('div', '', '', 'display:flex;flex-direction:column;align-items:center;gap:1rem');
    if (S.ads.binocDay !== today()) b.appendChild(button('green', t('binoc_ad'), async () => { const ok = await showRewarded(); if (!ok) { toast(t('ad_fail')); return; } S.ads.binocDay = today(); S.binoc += BINOC_LEVELS; save(); fin(true); }, { w: 28, sub: t('binoc_ad_sub'), play: true }));
    const pr = BOOSTS.find(x => x.id === 'binoc').price;
    b.appendChild(button('yellow', t('b_binoc'), () => { if (spend(pr)) { sfx('coin'); S.binoc += BINOC_LEVELS; save(); app.refreshTop(); fin(true); } else toast(t('not_enough')); }, { w: 28, sub: t('coins_n', pr), icon: 'coin' }));
    b.appendChild(button('red', t('resume'), () => fin(false), { w: 20, h: 4.6, size: 1.7 }));
    p.appendChild(b); return p;
  });
}

// ---------------- WORKSHOP (permanent upgrades) ----------------
export function workshopScreen(app) {
  const sc = screenShell(app, t('workshop_title')); const b = sc._body;
  b.appendChild(h('div', 'ot thin cream', t('workshop_sub'), 'text-align:center;font-size:1.5rem;margin-bottom:1.4rem'));
  for (const u of UPGRADES) {
    const l = S.up[u.id] || 0, max = u.prices.length, pr = upgradePrice(u.id);
    const val = { magnet: l * 10, heartCap: heartMax(), refill: [15, 12, 10][l], far: Math.max(1, farLevel()) }[u.id];
    let desc = t('up_' + u.id + '_d', val);
    if (u.id === 'far' && !farLevel()) desc = t('up_far_d', 1);
    const right = pr ? button('yellow', fmt(pr), () => { if (buyUpgrade(u.id)) { sfx('coin'); app.haptic('light'); app.refreshTop(); app.refreshScreen(sc, workshopScreen); } else toast(t('not_enough')); }, { w: 13, h: 4.4, size: 1.6, icon: 'coin' })
      : h('div', '', `<b style="color:#2e9e45;font-size:1.6rem">✓ ${t('maxed')}</b>`, 'width:13rem;text-align:center');
    b.appendChild(listRow(u.icon, t('up_' + u.id), desc, right, dots(l, max)));
  }
  b.appendChild(listRow('star', t('paint'), t('paint_d'), button('green', t('open'), () => app.openCollection(), { w: 13, h: 4.4, size: 1.7 })));
  return sc;
}

// ---------------- DAILY QUESTS ----------------
export function questsModal(app) {
  modal(close => {
    const list = questsSync();
    const p = panel('panel_win', 48, 46);
    p.appendChild(h('div', 'mtitle ot red', t('quests_title'), `top:-${p._top - 1.4}rem;font-size:2.6rem`));
    p.appendChild(closeBtn(close, `right:-.6rem;top:-${p._top - 1}rem`));
    p.appendChild(h('div', 'ot thin cream', t('quests_sub'), 'text-align:center;font-size:1.5rem;margin:-.4rem 0 1rem'));
    const box = h('div', '', '', 'padding:0 2.2rem'); p.appendChild(box);
    list.forEach(q => {
      const done = q.p >= q.goal;
      const bar = `<div class="progress" style="margin-top:.6rem;height:1.2rem"><b style="width:${q.p / q.goal * 100}%"></b></div><div style="font-size:1.1rem;color:#7a5530;margin-top:.2rem">${q.p}/${q.goal} · ${icon('coin', 1.4)} ${q.c}</div>`;
      let right;
      if (q.claimed) right = h('div', '', '<b style="color:#2e9e45;font-size:2.4rem">✓</b>', 'width:10rem;text-align:center');
      else right = button(done ? 'green' : 'yellow', t('claim'), () => {
        if (!done) return; q.claimed = true; addCoins(q.c); passAdd(60); save(); sfx('coin'); app.refreshTop(); close(); questsModal(app); if (app.home) app.showHome();
      }, { w: 10, h: 4.2, size: 1.6, cls: done ? '' : 'disabled' });
      box.appendChild(listRow(['check', 'star', 'coin'][list.indexOf(q)], t('q_' + q.id, q.goal), '', right, bar));
    });
    return p;
  }, { dismiss: true });
}

// ---------------- WEEKEND EXPRESS ----------------
export function expressModal(app) {
  modal(close => {
    const p = panel('panel_win', 48, 50);
    p.appendChild(h('div', 'mtitle ot red', t('express_title'), `top:-${p._top - 1.4}rem;font-size:2.4rem`));
    p.appendChild(closeBtn(close, `right:-.6rem;top:-${p._top - 1}rem`));
    p.appendChild(h('div', '', icon('ic_express', 10), 'text-align:center'));
    p.appendChild(h('div', 'ot thin cream', t('express_sub'), 'text-align:center;font-size:1.5rem;margin:.4rem 2rem .8rem'));
    const open = expressOpen();
    const tm = h('div', 'ot thin gold', '', 'text-align:center;font-size:1.5rem;margin-bottom:1rem'); p.appendChild(tm);
    const upd = () => { tm.textContent = t(open ? 'express_left' : 'express_opens', fmtDur(expressMsLeft())); };
    upd(); const iv = setInterval(() => { if (!document.body.contains(tm)) return clearInterval(iv); upd(); }, 30000);
    if (S.best < EXPRESS_FROM) { p.appendChild(h('div', 'ot thin cream', t('express_lock', EXPRESS_FROM), 'text-align:center;font-size:1.7rem')); return p; }
    const lv = expressLevels(), done = S.express.done || [];
    const row = h('div', 'row', '', 'justify-content:center;gap:1rem;margin:.4rem 0 1rem');
    lv.forEach((n, i) => {
      const d = done.includes(n), nxt = open && !d && lv.findIndex(x => !done.includes(x)) === i;
      const nd = h('div', 'node' + (nxt ? ' pulse' : ''), `<div class="bg" style="background-image:${bg(d ? 'lvl_done' : nxt ? 'lvl_cur' : open ? 'lvl_open' : 'lvl_lock')}"></div>${open || d ? `<span class="num" style="font-size:2rem">${d ? '✓' : i + 1}</span>` : ''}`,
        'position:relative;left:auto;top:auto;transform:none;width:7rem;height:7rem');
      if (nxt) nd.onclick = () => { sfx('button'); close(); app.startLevel(n, { express: true }); };
      row.appendChild(nd);
    });
    p.appendChild(row);
    p.appendChild(h('div', 'ot thin cream', done.length >= EXPRESS_N ? '✓ ' + t('express_done') : `${icon('ps_chest', 3)} ${t('express_chest')}`, 'text-align:center;font-size:1.5rem;margin-bottom:1rem'));
    if (open && done.length < EXPRESS_N) {
      const nx = lv.find(x => !done.includes(x));
      const w = h('div', '', '', 'text-align:center');
      w.appendChild(button('green', t('play'), () => { close(); app.startLevel(nx, { express: true }); }, { w: 20, h: 5.6, size: 2.4 }));
      p.appendChild(w);
    } else if (!open) p.appendChild(h('div', 'ot thin cream', t('express_closed'), 'text-align:center;font-size:1.7rem'));
    return p;
  }, { dismiss: true });
}
