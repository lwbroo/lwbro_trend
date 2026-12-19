/*
 * purchases.js — 原生 App 的 RevenueCat 入口。金鑰空著就不會 configure。
 */
const PairPurchases = (() => {
  'use strict';

  const ns = (typeof window !== 'undefined' && window.ZWBZ_NAMESPACE) ? window.ZWBZ_NAMESPACE : '';
  const env = { native: false, online: true, apiKey: '', platform: 'web', namespace: ns };

  function refreshEnv() {
    const cap = typeof window !== 'undefined' ? window.Capacitor : null;
    env.native = !!(cap && cap.isNativePlatform && cap.isNativePlatform());
    env.online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
    env.apiKey = '';
    try {
      const platform = cap && cap.getPlatform ? cap.getPlatform() : 'web';
      env.platform = platform;
      if (platform === 'android') env.apiKey = IapConfig.apiKeys.android || '';
      else if (platform === 'ios') env.apiKey = IapConfig.apiKeys.ios || '';
    } catch (e) { env.apiKey = ''; }
  }

  const bridge = {
    configure(opts) { return window.Purchases.configure(opts); },
    async getCustomerInfo() {
      const r = await window.Purchases.getCustomerInfo();
      return r.customerInfo || r;
    },
    getOfferings() { return window.Purchases.getOfferings(); },
    purchasePackage(pkg) { return window.Purchases.purchasePackage({ aPackage: pkg }); },
    async restorePurchases() {
      const r = await window.Purchases.restorePurchases();
      return r.customerInfo || r;
    }
  };

  const ctl = PurchasesCore.createPurchaseController({
    config: IapConfig,
    bridge,
    storage: (typeof localStorage !== 'undefined') ? localStorage : { getItem() { return null; }, setItem() {} },
    env
  });

  let listenerBound = false;
  async function refresh() {
    refreshEnv();
    if (env.native && ctl.snapshot().configured && window.Purchases) {
      try {
        ctl.updateCustomerInfo(await bridge.getCustomerInfo());
        window.dispatchEvent(new Event('zwbz-purchases-updated'));
      } catch (e) { /* Server revalidates every question if this refresh is offline. */ }
    }
    return ctl.snapshot();
  }
  async function init() {
    refreshEnv();
    const snap = await ctl.init();
    try {
      if (!listenerBound && env.native && window.Purchases && window.Purchases.addCustomerInfoUpdateListener) {
        listenerBound = true;
        window.Purchases.addCustomerInfoUpdateListener(info => {
          ctl.updateCustomerInfo(info.customerInfo || info);
          window.dispatchEvent(new Event('zwbz-purchases-updated'));
        });
      }
    } catch (e) { /* 沒有監聽也不影響購買 */ }
    return snap;
  }
  async function loadOfferings() { refreshEnv(); return ctl.loadOfferings(); }
  async function purchase(which) { refreshEnv(); return ctl.purchase(which); }
  async function restore() { refreshEnv(); return ctl.restore(); }
  function snapshot() { refreshEnv(); return ctl.snapshot(); }
  function paywall() { refreshEnv(); return ctl.paywall(); }
  function feedback(status) { return ctl.feedback(status); }

  return { init, refresh, loadOfferings, purchase, restore, snapshot, paywall, feedback };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PairPurchases;
