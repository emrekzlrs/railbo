// App configuration. Replace REAL ad unit IDs when the AdMob account is ready.
export const VERSION = '1.0.0';
export const ADS_TEST = true; // true -> Google test ads
export const AD_UNITS = {
  android: {
    interstitial: 'ca-app-pub-3940256099942544/1033173712',
    rewarded: 'ca-app-pub-3940256099942544/5224354917',
  },
  ios: {
    interstitial: 'ca-app-pub-3940256099942544/4411468910',
    rewarded: 'ca-app-pub-3940256099942544/1712485313',
  },
};
export const INTERSTITIAL_FROM_LEVEL = 16;  // no forced ads in the first 15 levels
export const INTERSTITIAL_EVERY = 2;       // one forced ad every 2 finished levels
export const NO_AD_AFTER_PURCHASE_MS = 10 * 60 * 1000;
export const PRIVACY_URL = 'https://kizilors.com/railbo/gizlilik';

// In-app products (store IDs) and display fallbacks
export const PRODUCTS = [
  { id: 'railbo_coins_600', type: 'consumable', coins: 600, price: '29,99 TL' },
  { id: 'railbo_coins_1800', type: 'consumable', coins: 1800, price: '79,99 TL', tag: '+%20' },
  { id: 'railbo_coins_4000', type: 'consumable', coins: 4000, price: '149,99 TL', tag: '+%33' },
  { id: 'railbo_coins_9000', type: 'consumable', coins: 9000, price: '299,99 TL', tag: 'best' },
  { id: 'railbo_starter', type: 'nonconsumable', coins: 3000, inf: 3, skin: 'redexp', price: '59,99 TL' },
  { id: 'railbo_noads', type: 'nonconsumable', noads: true, price: '149,99 TL' },
  { id: 'railbo_gold_1d', type: 'consumable', gold: 24, price: '39,99 TL' },
  { id: 'railbo_hearts_3h', type: 'consumable', inf: 3, price: '34,99 TL' },
  { id: 'railbo_pass', type: 'consumable', pass: true, price: '129,99 TL' },
];
