import { loadManifest, preload, sfx, audioUnlock, musicUpdate, audioPause, url } from './assets.js';
import { S, load, save, saveNow, canPlay, loseHeart, refillHearts, addCoins, spend, goldActive, addGold, levelCoins, PRICES, heartMax, heartMsLeft, infinite, heartMs, previewCount, magnetMult, BOOSTS, BINOC_LEVELS, questAdd, questsReady, expressLevels, EXPRESS_N,
  dailyAvailable, dailyIndex, claimDaily, DAILY, passAdd, passSync, stamp, ownSkin, tickHearts } from './state.js';
import { t, setLang, getLang } from './i18n.js';
import { WORLDS } from './worlds.js';
import { Game } from './game/game.js';
import { h, bg, icon, button, panel, modal, toast, setRoot, confetti, fmt, fmtTime, closeBtn, buildHome, worldsScreen, shopScreen, collectionScreen,
  achScreen, leagueScreen, passScreen, passportScreen, settingsModal, loadingScreen, boostModal, workshopScreen, questsModal, expressModal, peekModal } from './ui.js';
import { leagueSync, openChest } from './meta.js';
import { isNative, adsInit, iapInit, notifInit, schedule, showInterstitial, showRewarded, buy, onPurchase, shareFile, priceOf, haptic as rawHaptic } from './native.js';
import { PRODUCTS, INTERSTITIAL_FROM_LEVEL, INTERSTITIAL_EVERY, NO_AD_AFTER_PURCHASE_MS } from './config.js';
import LEVELS from './data/levels.json';
import STAGES from './data/match.json';
import { MatchGame } from './match/match.js';

const appEl = document.getElementById('app');
function setRem() {
  const w = window.innerWidth, hh = window.innerHeight;
  document.documentElement.style.fontSize = Math.min(w / 54, hh / 96) + 'px';
}
setRem(); window.addEventListener('resize', setRem);

class App {
  constructor() {
    this.viewWorld = 0; this.home = null; this.screens = []; this.game = null; this.gameLayer = null;
  }
  async boot() {
    load();
    if (S.settings.lang) setLang(S.settings.lang);
    document.documentElement.lang = getLang();
    await loadManifest();
    setRoot(appEl);
    this.viewWorld = Math.min(5, Math.floor(Math.min(299, S.best) / 50));
    const ld = loadingScreen(this.viewWorld); appEl.appendChild(ld);
    const W = WORLDS[this.viewWorld];
    const keys = ['logo', 'mapbg', W.ground, W.lm, 'lvl_open', 'lvl_lock', 'lvl_cur', 'star', 'star_off', 'coin', 'heart', 'btn_green', 'btn_red', 'btn_yellow', 'btn_gear', 'face5', 'panel_win', 'panel_lose',
      'passport', 'ps_pticket', 't_gold_l', 't_tr_l', 'lg_bronze', 'lg_silver', 'lg_gold', 'lg_diamond', ...W.decor.trees.concat(W.decor.houses).map(i => `d_${W.id}_${i}`)];
    const t0 = Date.now();
    const fontP = document.fonts ? Promise.all([document.fonts.load('900 20px "Fira Sans"'), document.fonts.load('800 20px "Fira Sans"')]).catch(() => {}) : null;
    await Promise.race([Promise.all([fontP, preload(keys, ld._set)]), new Promise(r => setTimeout(r, 9000))]);
    await new Promise(r => setTimeout(r, Math.max(0, 1600 - (Date.now() - t0))));
    ld.remove();
    const res = leagueSync();
    this.showHome();
    document.addEventListener('pointerdown', () => { audioUnlock(); musicUpdate(); }, { once: false });
    if (res) setTimeout(() => this.leagueResult(res), 600);
    else if (dailyAvailable() && S.best >= 3) setTimeout(() => { if (!this.game && !document.querySelector('.scrim')) this.dailyModal(); }, 700);
    // native services
    onPurchase(p => this.onPurchase(p));
    if (isNative) {
      try { adsInit(); } catch (e) {} try { iapInit().catch(() => {}); } catch (e) {} if (S.settings.notif && S.seen.notifAsked) notifInit().then(() => this.scheduleNotifs());
      try {
      const { App: CapApp } = await import('@capacitor/app');
      CapApp.addListener('backButton', () => this.back());
      CapApp.addListener('appStateChange', st => { if (!st.isActive) { saveNow(); audioPause(true); if (this.game && !this.game.paused && !this.game.endSent) this.pause(); this.scheduleNotifs(); } else { audioPause(false); tickHearts(); this.refreshTop(); } });
      } catch (e) { console.warn(e); }
      try { const { StatusBar } = await import('@capacitor/status-bar'); await StatusBar.hide(); } catch (e) {}
    }
  }
  haptic(k) { if (S.settings.vib) rawHaptic(k); }
  // ---------- navigation ----------
  showHome() {
    if (this.home) { clearInterval(this.home._tb._iv); this.home.remove(); }
    this.screens.forEach(s => { clearInterval(s._tb && s._tb._iv); s.remove(); }); this.screens = [];
    this.home = buildHome(this); appEl.prepend(this.home);
  }
  refreshTop() { if (this.home && this.home._tb) this.home._tb._upd(); this.screens.forEach(s => s._tb && s._tb._upd()); }
  openScreen(fn) { const sc = fn(this); appEl.appendChild(sc); this.screens.push(sc); return sc; }
  closeScreen(sc) { clearInterval(sc._tb && sc._tb._iv); sc.remove(); this.screens = this.screens.filter(s => s !== sc); this.showHomeSoft(); }
  showHomeSoft() { if (!this.screens.length && !this.game) this.showHome(); }
  refreshScreen(sc, fn) { const top = sc._body.scrollTop; clearInterval(sc._tb._iv); const n = fn(this); sc.replaceWith(n); this.screens = this.screens.map(s => s === sc ? n : s); n._body.scrollTop = top; }
  openWorlds() { this.openScreen(worldsScreen); }
  openShop() { this.openScreen(shopScreen); }
  openCollection() { this.openScreen(collectionScreen); }
  openAch() { this.openScreen(achScreen); }
  openLeague() { leagueSync(); this.openScreen(leagueScreen); }
  openPass() { this.openScreen(passScreen); }
  openPassport() { this.openScreen(passportScreen); }
  openWorkshop() { this.openScreen(workshopScreen); }
  questsModal() { questsModal(this); }
  expressModal() { expressModal(this); }
  settingsModal() { settingsModal(this); }
  back() {
    const sc = document.querySelector('.scrim'); if (sc) { sc.click(); return; }
    if (this.game) { if (!this.game.paused) this.pause(); return; }
    if (this.screens.length) { this.closeScreen(this.screens[this.screens.length - 1]); return; }
  }
  // ---------- level flow ----------
  startLevel(n, o = {}) {
    if (n > 300) return;
    if (n > S.best + 1 && !o.express) return;
    if (!this.home && !this.game) this.showHome(); // never leave an empty screen behind a dialog
    if (!canPlay()) { this.heartsModal(); return; }
    const lv = LEVELS[n - 1];
    if (STAGES[n] && !S.m3[n] && !o.express) { this.startMatch(n); return; }
    if (!o.boosts && n >= 6) { boostModal(this, lv, boosts => this.startLevel(n, { ...o, boosts })); return; }
    const bo = o.boosts || {};
    if (Object.values(bo).some(Boolean)) questAdd('boost');
    this.mode = o.express ? 'express' : 'normal';
    document.querySelectorAll('.scrim').forEach(e => e.remove());
    this.screens.forEach(s => { clearInterval(s._tb && s._tb._iv); s.remove(); }); this.screens = [];
    if (this.home) { clearInterval(this.home._tb._iv); this.home.remove(); this.home = null; }
    const { ld, minMs } = this.loader(lv);
    this.gameLayer = h('div', 'layer'); appEl.prepend(this.gameLayer);
    this.level = lv; this.contUsed = 0; this.adRevived = false;
    const g = new Game(this.gameLayer, lv, {
      gold: goldActive(), preview: previewCount(lv),
      slow: !!bo.slow, shield: !!bo.shield, deice: !!bo.deice, taps: bo.taps ? 3 : 0,
      onPeek: () => this.peek(),
      onShield: () => this.haptic('medium'),
      onEnd: r => this.levelEnd(r),
      onPause: () => this.pause(),
      onNeedTaps: () => this.needTaps(),
    });
    this.game = g;
    const t0 = Date.now();
    g.start().then(async () => {
      g.setPaused(true);
      await new Promise(r => setTimeout(r, Math.max(0, minMs - (Date.now() - t0))));
      ld.style.transition = 'opacity .2s'; ld.style.opacity = 0; setTimeout(() => ld.remove(), 200);
      if (this.game !== g) return;
      this.intro(lv, () => { g.setPaused(false); sfx('horn', 0.6); });
    });
    S.stats.played++; save();
  }
  // The fact screen shows when a new country starts and every 5th level; other levels open right away.
  loader(lv) {
    const full = this.factFor !== lv.world || lv.n % 5 === 0; this.factFor = lv.world;
    let ld; if (full) ld = loadingScreen(lv.world, false); else { ld = h('div', 'screen'); ld.style.cssText = 'background:#2a1a0c;z-index:80'; }
    appEl.appendChild(ld); return { ld, minMs: full ? 1700 : 200 };
  }
  // ---------- match-3 stage (comes before some levels) ----------
  startMatch(n) {
    const lv = LEVELS[n - 1], st = STAGES[n];
    document.querySelectorAll('.scrim').forEach(e => e.remove());
    this.screens.forEach(s => { clearInterval(s._tb && s._tb._iv); s.remove(); }); this.screens = [];
    if (this.home) { clearInterval(this.home._tb._iv); this.home.remove(); this.home = null; }
    this.mode = 'match'; this.level = lv; this.contUsed = 0; this.adRevived = false;
    const { ld, minMs } = this.loader(lv), t0 = Date.now();
    this.gameLayer = h('div', 'layer'); appEl.prepend(this.gameLayer);
    const g = this.game = new MatchGame(this.gameLayer, st, lv.world, { onPause: () => this.pause(), onEnd: r => this.matchEnd(n, r) });
    g.start().then(async () => {
      await new Promise(r => setTimeout(r, Math.max(0, minMs - (Date.now() - t0))));
      ld.style.transition = 'opacity .2s'; ld.style.opacity = 0; setTimeout(() => ld.remove(), 200);
      if (this.game !== g) return;
      const tips = []; const add = (key, title, text, ic) => { if (!S.seen[key]) tips.push({ key, title, text, ic }); };
      add('m_tut', t('m_tut_t'), t('m_tut'), 'm_red'); if (n >= 4) add('m_tut2', t('m_tut2_t'), t('m_tut2'), 'm_gold');
      if (st.crates.length) add('m_crate', t('m_crate_t'), t('m_crate'), 'm_crate'); if (st.ice.length) add('m_ice', t('m_ice_t'), t('m_ice'), 'w_snow');
      this.tips(tips, () => { if (this.game === g) g.setPaused(false); });
    });
  }
  matchEnd(n, r) {
    const g = this.game; if (!g) return; g.setPaused(true);
    if (r.win) {
      const coins = 10 + r.stars * 5; S.m3[n] = r.stars; addCoins(coins); save(); sfx('win'); this.haptic('light');
      modal(close => {
        const p = panel('panel_win', 44, 40); p.appendChild(h('div', 'mtitle ot red', t('m_win'), `top:-${p._top - 1.6}rem;font-size:2.7rem`));
        p.appendChild(h('div', 'row', [0, 1, 2].map(i => icon(i < r.stars ? 'star' : 'star_off', i === 1 ? 9 : 7)).join(''), 'justify-content:center;align-items:flex-end;gap:.4rem'));
        p.appendChild(h('div', 'row', `${icon('coin', 4)}<b class="ot gold" style="font-size:2.8rem;margin-left:.8rem">+${coins}</b>`, 'justify-content:center;margin:1rem 0'));
        p.appendChild(h('div', 'ot thin cream', t('m_win_sub'), 'text-align:center;font-size:1.9rem;margin-bottom:1.4rem'));
        const w = h('div', '', '', 'text-align:center'); w.appendChild(button('green', t('cont'), () => { close(); this.dropGame(); this.startLevel(n); }, { w: 24 })); p.appendChild(w); return p;
      });
      return;
    }
    sfx('lose'); const price = PRICES.moves5[Math.min(this.contUsed, PRICES.moves5.length - 1)];
    modal(close => {
      const p = panel('panel_lose', 44, 46); p.appendChild(h('div', 'mtitle ot', t('m_lose'), `top:-${p._top - 1.6}rem;font-size:2.7rem;--oc:#3b3b3b`));
      p.appendChild(h('div', '', icon('m_red', 9), 'text-align:center;margin-top:-.6rem')); p.appendChild(h('div', 'ot thin cream', t('m_lose_sub'), 'text-align:center;font-size:1.7rem;margin:.6rem 3rem 1.2rem'));
      const b = h('div', '', '', 'display:flex;flex-direction:column;align-items:center;gap:1rem');
      if (!this.adRevived) b.appendChild(button('green', t('m_plus'), async () => { const ok = await showRewarded(); if (ok) { this.adRevived = true; close(); g.addMoves(5); } else toast(t('ad_fail')); }, { w: 30, sub: t('watch_ad'), play: true }));
      b.appendChild(button('yellow', t('m_plus'), () => { if (spend(price)) { sfx('coin'); this.contUsed++; close(); g.addMoves(5); } else toast(t('not_enough')); }, { w: 30, sub: t('coins_n', price), icon: 'coin' }));
      b.appendChild(button('red', t('retry'), () => { close(); loseHeart(); this.dropGame(); this.startLevel(n); }, { w: 22, h: 4.8, size: 1.8 }));
      const home = h('div', 'rbtn', '', `background-image:${bg('btn_home')};margin-top:.4rem`); home.onclick = () => { sfx('button'); close(); loseHeart(); this.dropGame(); this.showHome(); }; b.appendChild(home);
      p.appendChild(b); return p;
    });
  }
  dropGame() { if (this.game) { this.game.destroy(); this.game = null; } if (this.gameLayer) { this.gameLayer.remove(); this.gameLayer = null; } }
  intro(lv, done) {
    const shown = [];
    const add = (key, title, text, ic) => { if (!S.seen[key]) shown.push({ key, title, text, ic }); };
    if (lv.n === 1) add('tut1', t('level') + ' 1', t('tut1'), 'lever');
    if (lv.entries.length >= 2) add('two', getLang() === 'tr' ? 'İKİ TÜNEL' : 'TWO TUNNELS', t('tut_two') + ' ' + t('tut_sig'), 'sig_red');
    if (lv.weather && lv.weather !== 'night') add('w_' + lv.weather, t('w_' + lv.weather), t('w_' + lv.weather + '_d'), 'w_' + lv.weather);
    if (lv.weather === 'night' || lv.world === 5) add('w_night', t('w_night'), t('w_night_d'), 'stamp5');
    if (lv.cows && lv.cows.length) add('cow', getLang() === 'tr' ? 'İNEK!' : 'COW!', t('cow_d'), 'cow0');
    if (lv.crossing) add('cross', getLang() === 'tr' ? 'HEMZEMİN GEÇİT' : 'LEVEL CROSSING', t('cross_d'), 'cross_closed');
    if (lv.n >= 3 && lv.tips && lv.tips.length) add('tips', t('tip'), t('passenger_hurry'), 'bub_hurry');
    if (previewCount(lv) === 0) add('hidden', t('hidden_title'), t('hidden_intro'), 'ic_binoc');
    this.tips(shown, done);
  }
  tips(shown, done) {
    const next = () => {
      const it = shown.shift(); if (!it) { done(); return; }
      S.seen[it.key] = 1; save();
      modal(close => {
        const p = panel('panel_win', 44, 30);
        p.appendChild(h('div', 'mtitle ot red', it.title, `top:-${p._top - 1.6}rem;font-size:2.8rem`));
        p.appendChild(h('div', '', `${icon(it.ic, 9)}`, 'text-align:center;margin-top:.4rem'));
        p.appendChild(h('div', 'ot thin cream', it.text, 'text-align:center;font-size:1.9rem;padding:1rem 3rem 1.6rem;line-height:1.35'));
        const w = h('div', '', '', 'text-align:center'); w.appendChild(button('green', t('hint_ok'), () => { close(); next(); }, { w: 18 })); p.appendChild(w);
        return p;
      });
    };
    next();
  }
  pause() {
    if (!this.game || this.game.endSent || document.querySelector('.scrim')) return;
    this.game.setPaused(true);
    modal(close => {
      const p = panel('panel_win', 42, 40);
      p.appendChild(h('div', 'mtitle ot red', t('pause'), `top:-${p._top - 1.4}rem`));
      const b = h('div', '', '', 'display:flex;flex-direction:column;align-items:center;gap:1.2rem;padding-top:1rem');
      b.appendChild(button('green', t('resume'), () => { close(); this.game && this.game.setPaused(false); }, { w: 26 }));
      b.appendChild(button('yellow', t('retry'), () => { close(); loseHeart(); this.leaveGame(() => this.startLevel(this.level.n, { express: this.mode === 'express' })); }, { w: 26 }));
      b.appendChild(button('red', t('home'), () => { close(); loseHeart(); this.leaveGame(); }, { w: 26, sub: t('quit_warn') }));
      const row = h('div', 'row', '', 'gap:1.6rem;margin-top:.6rem');
      for (const [k, key] of [['sound', 'btn_sound'], ['music', 'btn_music'], ['vib', 'btn_vib']]) {
        const r = h('div', 'rbtn', '', `background-image:${bg(key)};opacity:${S.settings[k] ? 1 : .45}`);
        r.onclick = () => { S.settings[k] = !S.settings[k]; r.style.opacity = S.settings[k] ? 1 : .45; save(); musicUpdate(); sfx('button'); };
        row.appendChild(r);
      }
      b.appendChild(row); p.appendChild(b); return p;
    });
  }
  needTaps() {
    if (!this.game) return;
    this.game.setPaused(true);
    modal(close => {
      const p = panel('panel_win', 42, 30);
      p.appendChild(h('div', 'mtitle ot red', t('taps_out'), `top:-${p._top - 1.6}rem;font-size:2.4rem`));
      p.appendChild(h('div', '', icon('lever', 8), 'text-align:center'));
      const b = h('div', '', '', 'display:flex;flex-direction:column;align-items:center;gap:1rem;padding-top:1rem');
      b.appendChild(button('green', t('taps_add'), async () => { const ok = await showRewarded(); if (ok) { this.game.addTaps(3); close(); this.game.setPaused(false); } else toast(t('ad_fail')); }, { w: 28, sub: t('watch_ad'), play: true }));
      b.appendChild(button('yellow', t('taps_add'), () => { if (spend(PRICES.taps3)) { sfx('coin'); this.game.addTaps(3); close(); this.game.setPaused(false); } else toast(t('not_enough')); }, { w: 28, sub: t('coins_n', PRICES.taps3), icon: 'coin' }));
      b.appendChild(button('red', t('resume'), () => { close(); this.game.setPaused(false); }, { w: 20, h: 4.6, size: 1.7 }));
      p.appendChild(b); return p;
    });
  }
  leaveGame(after) {
    const go = () => {
      if (this.game) { this.game.destroy(); this.game = null; }
      if (this.gameLayer) { this.gameLayer.remove(); this.gameLayer = null; }
      if (after) after(); else this.showHome();
    };
    this.maybeInterstitial().then(go);
  }
  async maybeInterstitial() {
    if (S.noAds || !this.level || this.level.n < INTERSTITIAL_FROM_LEVEL) return;
    if (Date.now() - (S.ads.lastPurchase || 0) < NO_AD_AFTER_PURCHASE_MS) return;
    if (S.ads.since >= INTERSTITIAL_EVERY) { S.ads.since = 0; save(); await showInterstitial(); }
  }
  levelEnd(r) {
    const lv = this.level, sim = r.sim;
    const g0 = this.game, express = this.mode === 'express';
    questAdd('deliver', sim.delivered); if (g0 && g0.combo15) questAdd('combo', g0.combo15);
    if (r.win) {
      S.ads.since++;
      const stars = sim.stars(), prev = S.stars[lv.n] || 0;
      let firstClear = false;
      if (!express) {
        S.stars[lv.n] = Math.max(prev, stars);
        firstClear = lv.n > S.best;
        if (firstClear) S.best = lv.n;
        if (stars === 3 && prev < 3) S.stats.threeStars++;
      } else if (!S.express.done.includes(lv.n)) S.express.done.push(lv.n);
      S.stats.wins++; S.stats.delivered += sim.delivered; S.stats.tips += sim.tips.filter(x => x.used).length;
      questAdd('win'); if (stars === 3) questAdd('three'); if (g0 && !g0.crashes) questAdd('clean');
      if (S.binoc > 0) S.binoc--;
      const combo = g0 ? g0.comboMult : 1, mag = magnetMult();
      let coins = Math.round((levelCoins(stars, lv.boss) + sim.coinsTip) * combo * mag * (express ? 2 : 1));
      const gold = goldActive(); if (gold) coins *= 2;
      addCoins(coins);
      this.lastBonus = { combo, mag, express };
      if (express && S.express.done.length === EXPRESS_N && !S.express.chest) { S.express.chest = 1; this.pendingChest = 2; }
      S.league.score += stars; passAdd(sim.delivered * 5 + stars * 10);
      let newStamp = false;
      if (firstClear && !express && lv.n % 50 === 0) newStamp = stamp(lv.world);
      save(); sfx('win'); this.haptic('light');
      this.winModal(lv, stars, coins, gold, newStamp);
    } else {
      S.stats.crashes += r.kind === 'crash' ? 1 : 0; save();
      sfx('lose'); this.loseModal(lv, r);
    }
  }
  winModal(lv, stars, coins, gold, newStamp) {
    const g = this.game;
    let doubled = false;
    modal(close => {
      const wrap = h('div', '', '', 'position:relative');
      wrap.appendChild(h('div', 'rays'));
      const p = panel('panel_win', 44, 52);
      p.appendChild(h('div', 'mtitle ot red', t(['win1', 'win1', 'win2', 'win3'][stars]), `top:-${p._top - 1.4}rem;font-size:3.2rem`));
      const st = h('div', 'row', '', 'justify-content:center;gap:.4rem;height:10rem;align-items:flex-end');
      for (let i = 0; i < 3; i++) {
        const e = h('div', 'icon', '', `width:${i === 1 ? 10 : 8}rem;height:${i === 1 ? 10 : 8}rem;background-image:${bg(i < stars ? 'star' : 'star_off')};transform:scale(0);transition:transform .35s cubic-bezier(.3,1.6,.5,1)${i !== 1 ? ';margin-bottom:-.6rem' : ''}`);
        st.appendChild(e); setTimeout(() => { e.style.transform = 'scale(1)'; if (i < stars) sfx('star', 0.7, 1 + i * 0.12); }, 250 + i * 280);
      }
      p.appendChild(st);
      p.appendChild(h('div', 'ot thin cream', t('completed', lv.n), 'text-align:center;font-size:1.8rem;margin-top:1rem'));
      const cv = h('div', 'row', `${icon('coin', 5)}<b class="ot gold cv" style="font-size:3.4rem;margin-left:1rem">+${coins}</b>${gold ? `<span style="margin-left:.8rem;background:#f2b632;border-radius:1rem;padding:.2rem .6rem;color:#7a4d06;font-size:1.2rem">x2 ${icon('t_gold_l', 3.4, 'height:1.4rem')}</span>` : ''}`,
        'justify-content:center;background:rgba(0,0,0,.25);border-radius:1.6rem;margin:1rem 6rem;padding:.8rem');
      p.appendChild(cv);
      const lb = this.lastBonus || {}; const tags = [];
      if (lb.combo > 1) tags.push(t('combo_bonus', lb.combo)); if (lb.mag > 1) tags.push(t('magnet_bonus', Math.round((lb.mag - 1) * 100))); if (lb.express) tags.push(t('express') + ' x2');
      if (tags.length) p.appendChild(h('div', 'ot thin gold', tags.join(' · '), 'text-align:center;font-size:1.4rem;margin-top:-.4rem'));
      const b = h('div', '', '', 'display:flex;flex-direction:column;align-items:center;gap:1rem;padding-top:.6rem');
      const x2 = button('yellow', t('x2coins'), async () => {
        if (doubled) return; const ok = await showRewarded();
        if (ok) { doubled = true; addCoins(coins); sfx('coin'); cv.querySelector('.cv').textContent = '+' + coins * 2; x2.classList.add('disabled'); this.refreshTop(); } else toast(t('ad_fail'));
      }, { w: 30, sub: t('watch_ad'), play: true });
      b.appendChild(x2);
      const next = Math.min(300, lv.n + 1);
      b.appendChild(button('green', t('cont'), () => { close(); this.leaveGame(() => {
        if (this.mode === 'express') { this.showHome(); this.afterExpress(); return; }
        if (newStamp) this.stampModal(lv.world, () => this.afterWin(next)); else this.afterWin(next); }); }, { w: 26 }));
      const row = h('div', 'row', '', 'gap:2rem;margin-top:.4rem');
      const home = h('div', 'rbtn', '', `background-image:${bg('btn_home')}`); home.onclick = () => { sfx('button'); close(); this.leaveGame(() => { if (newStamp) this.stampModal(lv.world, () => this.showHome()); else this.showHome(); }); };
      const share = h('div', 'rbtn', `<span class="ot thin" style="position:absolute;left:50%;bottom:-1.8rem;transform:translateX(-50%);font-size:1.1rem;white-space:nowrap">${t('share')}</span>`, `background-image:${bg('btn_arrow')}`);
      share.onclick = async () => { sfx('button'); const blob = g && await g.rec.clip(); if (blob) { try { await shareFile(blob, 'railbo-' + lv.n + (blob.type.includes('mp4') ? '.mp4' : '.webm'), 'Railbo 🚂 ' + t('levelN', lv.n)); } catch (e) {} } else toast('—'); };
      row.appendChild(home); if (g && g.rec.ok) row.appendChild(share);
      b.appendChild(row);
      p.appendChild(b);
      const m = h('div', 'icon bob', '', `position:absolute;left:-6rem;bottom:-6rem;width:16rem;height:20rem;background-image:${bg('mascot0')}`);
      wrap.appendChild(p); wrap.appendChild(m);
      setTimeout(() => confetti(document.querySelector('.scrim') || appEl), 50);
      return wrap;
    });
  }
  afterExpress() {
    if (this.pendingChest) { const c = openChest(this.pendingChest); this.pendingChest = 0; save(); toast(`${t('chest_open')}<br>+${c.coins} ${t('coins')}`, 2400); this.refreshTop(); }
    this.expressModal();
  }
  peek() { // tapped a hidden departure -> offer binoculars
    if (!this.game) return;
    this.game.setPaused(true);
    peekModal(this, ok => { if (ok && this.game) this.game.setPreview(previewCount(this.level)); this.game && this.game.setPaused(false); });
  }
  afterWin(next) {
    if (isNative && S.best >= 3 && !S.seen.notifAsked && S.settings.notif) { S.seen.notifAsked = 1; save(); notifInit().then(() => this.scheduleNotifs()); }
    // world finished -> move map view
    this.viewWorld = Math.min(5, Math.floor((next - 1) / 50));
    if (next <= 300 && canPlay()) this.startLevel(next); else this.showHome();
  }
  loseModal(lv, r) {
    const g = this.game, sim = r.sim;
    const reason = r.reason === 'wrong' ? t('fail_wrong') : r.reason === 'cow' ? t('crash_cow') : r.reason === 'car' ? t('crash_car') : t('crash_train');
    const price = PRICES.continue[Math.min(this.contUsed, PRICES.continue.length - 1)];
    modal(close => {
      const p = panel('panel_lose', 44, 52);
      p.appendChild(h('div', 'mtitle ot', r.kind === 'crash' ? t('crash') : (getLang() === 'tr' ? 'OLMADI!' : 'OOPS!'), `top:-${p._top - 1.4}rem;font-size:3.2rem;--oc:#3b3b3b`));
      p.appendChild(h('div', '', icon(r.kind === 'crash' ? 'boom' : 'warn', r.kind === 'crash' ? 13 : 8), 'text-align:center;margin-top:-1rem'));
      p.appendChild(h('div', 'ot thin cream', reason, 'text-align:center;font-size:1.8rem;margin:.4rem 0 1.2rem'));
      const b = h('div', '', '', 'display:flex;flex-direction:column;align-items:center;gap:1rem');
      const doRevive = () => { close(); if (r.reason === 'wrong') { sim.wrong = 2; sim.done = false; this.game.endSent = false; this.game.setPaused(false); } else this.game.revive(); };
      if (!this.adRevived) b.appendChild(button('green', t('revive_ad'), async () => { const ok = await showRewarded(); if (ok) { this.adRevived = true; doRevive(); } else toast(t('ad_fail')); }, { w: 34, sub: t('revive_ad_sub'), play: true }));
      b.appendChild(button('yellow', t('revive_coins'), () => { if (spend(price)) { sfx('coin'); this.contUsed++; doRevive(); } else { toast(t('not_enough')); } }, { w: 30, sub: t('coins_n', price), icon: 'coin' }));
      b.appendChild(button('red', t('retry'), () => { close(); this.finalFail(() => this.startLevel(lv.n, { express: this.mode === 'express' })); }, { w: 22, h: 4.8, size: 1.8 }));
      const home = h('div', 'rbtn', '', `background-image:${bg('btn_home')};margin-top:.4rem`); home.onclick = () => { sfx('button'); close(); this.finalFail(); };
      b.appendChild(home);
      p.appendChild(b);
      return p;
    });
  }
  finalFail(after) { S.ads.since++; loseHeart(); save(); this.leaveGame(() => { if (after && canPlay()) after(); else if (after) { this.showHome(); this.heartsModal(); } else this.showHome(); }); }
  stampModal(world, done) {
    modal(close => {
      const W = WORLDS[world];
      const p = panel('panel_win', 44, 40);
      p.appendChild(h('div', 'mtitle ot red', t('stamp_new'), `top:-${p._top - 1.4}rem`));
      const s = h('div', 'icon', '', `display:block;margin:0 auto;width:16rem;height:16rem;background-image:${bg(W.stamp)};transform:scale(3) rotate(-30deg);opacity:0;transition:all .45s cubic-bezier(.5,1.6,.5,1)`);
      p.appendChild(s); setTimeout(() => { s.style.transform = 'scale(1) rotate(-12deg)'; s.style.opacity = 1; sfx('switch', 1, 0.7); this.haptic('medium'); }, 200);
      p.appendChild(h('div', 'ot thin cream', t('world_done', t(W.key)), 'text-align:center;font-size:2rem;margin:1rem 0'));
      if (world < 5) p.appendChild(h('div', 'ot thin', t('new_world', t(WORLDS[world + 1].key)), 'text-align:center;font-size:1.5rem;margin-bottom:1rem'));
      const w = h('div', '', '', 'text-align:center'); w.appendChild(button('green', t('cont'), () => { close(); done(); }, { w: 22 })); p.appendChild(w);
      setTimeout(() => confetti(document.querySelector('.scrim')), 100);
      return p;
    });
  }
  // ---------- hearts / gold / daily ----------
  heartsModal() {
    modal(close => {
      const p = panel('panel_lose', 44, 40);
      const full = S.hearts >= heartMax() || infinite();
      p.appendChild(h('div', 'mtitle ot', full ? t('hearts_full') : t('no_hearts'), `top:-${p._top - 1.6}rem;font-size:2.6rem;--oc:#3b3b3b`));
      p.appendChild(closeBtn(close, `right:-.6rem;top:-${p._top - 1}rem`));
      const row = h('div', 'row', '', 'justify-content:center;gap:.4rem;margin:.6rem 0');
      for (let i = 0; i < heartMax(); i++) row.innerHTML += icon(i < S.hearts || infinite() ? 'heart' : 'heart_off', 5);
      p.appendChild(row);
      const tm = h('div', 'ot thin cream', '', 'text-align:center;font-size:1.7rem;margin-bottom:1rem'); p.appendChild(tm);
      const upd = () => { tm.textContent = infinite() ? t('inf_hearts') + ' · ' + fmtTime(S.infUntil - Date.now()) : S.hearts >= heartMax() ? t('hearts_full') : t('next_heart', fmtTime(heartMsLeft())); };
      upd(); const iv = setInterval(() => { if (!document.body.contains(tm)) return clearInterval(iv); upd(); }, 1000);
      const b = h('div', '', '', 'display:flex;flex-direction:column;align-items:center;gap:1rem');
      if (!full) {
        b.appendChild(button('green', '+1 ' + (getLang() === 'tr' ? 'CAN' : 'LIFE'), async () => { const ok = await showRewarded(); if (ok) { S.hearts = Math.min(heartMax(), S.hearts + 1); save(); this.refreshTop(); close(); } else toast(t('ad_fail')); }, { w: 28, sub: t('watch_ad'), play: true }));
        b.appendChild(button('yellow', t('refill'), () => { if (spend(PRICES.hearts)) { refillHearts(); sfx('coin'); this.refreshTop(); close(); } else toast(t('not_enough')); }, { w: 28, sub: t('coins_n', PRICES.hearts), icon: 'coin' }));
      }
      b.appendChild(button('green', t('inf_hearts') + ' 3' + (getLang() === 'tr' ? 's' : 'h'), () => { close(); this.purchase('railbo_hearts_3h'); }, { w: 28, h: 4.8, size: 1.7 }));
      p.appendChild(b); return p;
    }, { dismiss: true });
  }
  goldModal() {
    modal(close => {
      const p = panel('panel_win', 44, 40);
      p.appendChild(h('div', 'mtitle ot red', t('gold_train'), `top:-${p._top - 1.4}rem`));
      p.appendChild(closeBtn(close, `right:-.6rem;top:-${p._top - 1}rem`));
      p.appendChild(h('div', 'icon', '', `display:block;margin:0 auto;width:30rem;height:7rem;background-image:${bg('t_gold_l')}`));
      p.appendChild(h('div', 'ot thin cream', t('gold_train_sub'), 'text-align:center;font-size:1.7rem;margin:1rem 2rem'));
      if (goldActive()) p.appendChild(h('div', 'ot thin gold', t('active_until', fmtTime(S.goldUntil - Date.now())), 'text-align:center;font-size:1.7rem;margin-bottom:1rem'));
      const b = h('div', '', '', 'display:flex;flex-direction:column;align-items:center;gap:1rem');
      b.appendChild(button('yellow', '24 ' + (getLang() === 'tr' ? 'SAAT' : 'HOURS'), () => { close(); this.purchase('railbo_gold_1d'); }, { w: 28, sub: this.price('railbo_gold_1d') }));
      b.appendChild(button('green', '24 ' + (getLang() === 'tr' ? 'SAAT' : 'HOURS'), () => { if (spend(PRICES.gold24)) { addGold(24); sfx('coin'); close(); this.showHome(); } else toast(t('not_enough')); }, { w: 28, sub: t('coins_n', fmt(PRICES.gold24)), icon: 'coin' }));
      b.appendChild(h('div', '', `${t('gold12')}: 7. ${getLang() === 'tr' ? 'gün serisi' : 'day streak'}`, 'color:#ffe9a8;font-size:1.3rem;margin-top:.4rem'));
      p.appendChild(b); return p;
    }, { dismiss: true });
  }
  price(id) { return priceOf(id); }
  dailyModal() {
    modal(close => {
      const p = panel('panel_win', 48, 66);
      p.appendChild(h('div', 'mtitle ot red', t('daily_title'), `top:-${p._top - 1.4}rem`));
      p.appendChild(closeBtn(close, `right:-.6rem;top:-${p._top - 1}rem`));
      p.appendChild(h('div', 'ot thin cream', t('daily_sub'), 'text-align:center;font-size:1.5rem;margin-bottom:1rem'));
      const avail = dailyAvailable(), idx = dailyIndex();
      const g = h('div', '', '', 'display:grid;grid-template-columns:repeat(3,1fr);gap:1rem;padding:0 2.4rem');
      DAILY.slice(0, 6).forEach((d, i) => {
        const done = i < idx || (!avail && i === idx), today = avail && i === idx;
        const c = h('div', 'card' + (today ? ' hi' : ''), `<div style="position:absolute;left:50%;top:-1rem;transform:translateX(-50%);background:${today ? '#e2271d' : '#7a1f14'};color:#fff;border-radius:1.2rem;padding:.2rem .9rem;font-size:1.1rem;white-space:nowrap">${t('day_n', i + 1)}</div>
          <div style="text-align:center;padding-top:1.6rem;opacity:${done ? .5 : 1}">${icon('coin', 5)}<div style="font-size:1.8rem">${d.c}</div></div>${done ? `<i class="icon" style="position:absolute;right:.4rem;top:.6rem;width:2.8rem;height:2.8rem;background-image:${bg('check')}"></i>` : ''}`, 'height:11rem');
        g.appendChild(c);
      });
      p.appendChild(g);
      const d7 = h('div', 'card' + (avail && idx === 6 ? ' hi' : ''), `<div style="position:absolute;left:50%;top:-1rem;transform:translateX(-50%);background:#c98a10;color:#fff;border-radius:1.2rem;padding:.2rem .9rem;font-size:1.1rem">${t('day_n', 7)}</div>
        <div class="row" style="justify-content:center;gap:1rem;padding-top:1.4rem">${icon('t_gold_l', 16, 'height:4.4rem')}<div style="font-size:1.4rem;color:#7a4d06">${t('gold12')}<br>+ ${icon('coin', 2)} 300</div></div>`, 'height:9rem;margin:1.4rem 2.4rem 1rem');
      p.appendChild(d7);
      p.appendChild(h('div', 'ot thin gold', t('streak', S.daily.streak), 'text-align:center;font-size:1.5rem;margin-bottom:.8rem'));
      const b = h('div', '', '', 'display:flex;flex-direction:column;align-items:center;gap:1rem');
      if (avail) {
        const amt = DAILY[idx].c;
        b.appendChild(button('green', `${t('collect')}: ${amt}`, () => { claimDaily(1); sfx('coin'); this.refreshTop(); close(); this.showHome(); }, { w: 26 }));
        b.appendChild(button('yellow', t('collect_x2'), async () => { const ok = await showRewarded(); if (ok) { claimDaily(2); sfx('coin'); this.refreshTop(); close(); this.showHome(); } else toast(t('ad_fail')); }, { w: 28, sub: t('watch_ad'), play: true }));
      }
      p.appendChild(b); return p;
    }, { dismiss: true });
  }
  leagueResult(res) {
    modal(close => {
      const p = panel('panel_win', 44, 36);
      p.appendChild(h('div', 'mtitle ot red', t('league_title'), `top:-${p._top - 1.4}rem;font-size:2.8rem`));
      const TI = ['bronze', 'silver', 'gold', 'diamond'];
      p.appendChild(h('div', '', icon('lg_' + TI[res.to], 10), 'text-align:center'));
      p.appendChild(h('div', 'ot thin cream', `#${res.rank} · ${t('lg_' + TI[res.to])}`, 'text-align:center;font-size:2.2rem;margin:.6rem 0'));
      if (res.coins) p.appendChild(h('div', 'row', `${icon('coin', 4)}<b class="ot gold" style="font-size:2.6rem;margin-left:.8rem">+${res.coins}</b>`, 'justify-content:center;margin-bottom:1rem'));
      const w = h('div', '', '', 'text-align:center'); w.appendChild(button('green', t('cont'), () => { close(); this.showHome(); }, { w: 22 })); p.appendChild(w);
      return p;
    });
  }
  claimPass(i, prem, r) {
    (prem ? S.pass.claimedP : S.pass.claimedF).push(i);
    if (r.c) addCoins(r.c);
    if (r.inf) S.infUntil = Math.max(Date.now(), S.infUntil) + 3600e3;
    if (r.gold) addGold(r.gold);
    if (r.skin) ownSkin(r.skin);
    if (r.chest) { const c = openChest(r.chest); toast(`${t('chest_open')}<br>+${c.coins} ${t('coins')}${c.inf ? '<br>∞ 1' + (getLang() === 'tr' ? 's' : 'h') : ''}`, 2200); }
    else toast('✓'); sfx('coin'); save(); this.refreshTop();
  }
  async freeCoins() {
    const d = new Date().toDateString();
    if (S.ads.freeCoinsDay !== d) { S.ads.freeCoinsDay = d; S.ads.freeCoinsN = 0; }
    if (S.ads.freeCoinsN >= 3) { toast(getLang() === 'tr' ? 'Bugünlük bu kadar, yarın tekrar gel!' : 'That\'s all for today, come back tomorrow!'); return; }
    const ok = await showRewarded();
    if (ok) { S.ads.freeCoinsN++; addCoins(50); sfx('coin'); this.refreshTop(); toast('+50 ' + t('coins')); } else toast(t('ad_fail'));
  }
  // ---------- purchases ----------
  async purchase(id) {
    const ok = await buy(id);
    if (!ok && isNative) toast(t('purchase_fail'));
  }
  onPurchase({ id, restore }) {
    const p = PRODUCTS.find(x => x.id === id); if (!p) return;
    if (restore) { // owned non-consumables
      if (p.noads) S.noAds = true;
      if (id === 'railbo_starter') { S.starterBought = true; ownSkin('redexp'); }
      save(); return;
    }
    S.ads.lastPurchase = Date.now(); S.purchases.push({ id, at: Date.now() });
    if (p.coins) addCoins(p.coins);
    if (p.inf) S.infUntil = Math.max(Date.now(), S.infUntil) + p.inf * 3600e3;
    if (p.gold) addGold(p.gold);
    if (p.noads) S.noAds = true;
    if (p.skin) ownSkin(p.skin);
    if (id === 'railbo_starter') S.starterBought = true;
    if (p.pass) { passSync(); S.pass.premium = true; }
    save(); sfx('win'); toast(t('purchase_ok'));
    this.refreshTop();
    if (!this.game) { const top = this.screens[this.screens.length - 1]; if (top) { this.closeScreen(top); } this.showHome(); }
  }
  // ---------- notifications ----------
  scheduleNotifs() {
    if (!isNative || !S.settings.notif) { schedule([]); return; }
    const list = [];
    if (S.hearts < heartMax() && !infinite()) list.push({ id: 1, title: 'Railbo', body: t('n_hearts'), at: new Date(Date.now() + heartMsLeft() + (heartMax() - S.hearts - 1) * heartMs()) });
    const tm = new Date(); tm.setDate(tm.getDate() + 1); tm.setHours(19, 0, 0, 0);
    list.push({ id: 2, title: 'Railbo', body: t('n_daily'), at: tm });
    const d3 = new Date(Date.now() + 3 * 864e5); d3.setHours(18, 30, 0, 0);
    list.push({ id: 3, title: 'Railbo', body: t('n_come'), at: d3 });
    schedule(list);
  }
}

const app = new App();
window.__app = app; // handy for debugging
function showFatal(e) {
  try { console.error('BOOT', e); const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#2a1a0c;color:#ffe9a8;font:14px sans-serif;padding:24px;white-space:pre-wrap;overflow:auto';
    d.textContent = 'Railbo açılırken hata oluştu:\n\n' + (e && (e.stack || e.message) || e); document.body.appendChild(d); } catch (x) {}
}
window.addEventListener('error', ev => { if (!app.home && !app.game) showFatal(ev.error || ev.message); });
window.addEventListener('unhandledrejection', ev => { if (!app.home && !app.game) showFatal(ev.reason); });
app.boot().catch(showFatal);
