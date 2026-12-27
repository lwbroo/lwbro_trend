/*
 * purchases-core.js — 購買與權限的純邏輯（不碰原生 SDK）。
 * 月訂與買斷共用同一個 entitlement。月訂另外以「目前有效的訂閱商品」打開每月流月。
 */
const PurchasesCore = (() => {
  'use strict';

  function isUsableKey(key) {
    if (!key || typeof key !== 'string') return false;
    const k = key.trim();
    if (!k || k.startsWith('REVENUECAT_') || k === 'REPLACE_ME') return false;
    return /^[A-Za-z0-9_]{12,80}$/.test(k);
  }

  function isConfigured(config) {
    if (!config || !config.entitlementId) return false;
    const monthly = config.products && config.products.monthly;
    const lifetime = config.products && config.products.lifetime;
    if (!monthly || !monthly.productId || !lifetime || !lifetime.productId) return false;
    const keys = config.apiKeys || {};
    return isUsableKey(keys.ios) || isUsableKey(keys.android);
  }

  function emptyAccess() {
    return { plus: false, monthly: false, lifetime: false };
  }

  function resolveAccess(customerInfo, config) {
    if (!customerInfo || !config || !config.entitlementId) return emptyAccess();
    const monthlyId = config.products.monthly.productId;
    const lifetimeId = config.products.lifetime.productId;
    const active = customerInfo.entitlements && customerInfo.entitlements.active;
    const ent = active && active[config.entitlementId];
    // 權限只認同一個 entitlement。退款或到期後 active 會空，不能單靠歷史交易續留。
    if (!ent || (ent.expirationDate && Date.parse(ent.expirationDate) <= Date.now())) return emptyAccess();
    const entProduct = ent.productIdentifier || ent.productId || '';
    const subs = Array.isArray(customerInfo.activeSubscriptions) ? customerInfo.activeSubscriptions : [];
    const purchased = new Set(customerInfo.allPurchasedProductIdentifiers || []);
    const nons = customerInfo.nonSubscriptionTransactions || [];
    const monthly = entProduct === monthlyId || subs.includes(monthlyId);
    const lifetime = entProduct === lifetimeId
      || purchased.has(lifetimeId)
      || nons.some(t => t && (t.productIdentifier === lifetimeId || t.productId === lifetimeId));
    const access = { plus: true, monthly, lifetime };
    if (monthly && entProduct === monthlyId && (ent.willRenew === false || !!ent.unsubscribeDetectedAt)) access.aiQaRevoked = true;
    return access;
  }

  function classifyPurchaseError(err) {
    if (!err) return 'failed';
    const code = String(err.code != null ? err.code : (err.errorCode != null ? err.errorCode : ''));
    if (err.userCancelled || code === '1') return 'cancelled';
    if (code === '20') return 'pending';
    if (code === '10' || code === '35') return 'network';
    if (code === '5' || code === '23') return 'unavailable';
    return 'failed';
  }

  function pickPackage(offerings, config, which) {
    if (!offerings || !config || !config.products || !config.products[which]) return null;
    const spec = config.products[which];
    const named = offerings.all && offerings.all[config.offeringId];
    const offering = named || offerings.current;
    if (!offering || !Array.isArray(offering.availablePackages)) return null;
    return offering.availablePackages.find(p =>
      p && (p.identifier === spec.packageIdentifier || (p.product && p.product.identifier === spec.productId))
    ) || null;
  }

  function priceOf(pkg) {
    if (!pkg || !pkg.product || !pkg.product.priceString) return '';
    return String(pkg.product.priceString);
  }

  function validatePlatformCopy(config) {
    if (!config.platformEnabled || !config.platformEnabled.android) return true;
    const copy = config.copy && config.copy.android;
    const required = ['autoRenew', 'cancel', 'lifetimeNote', 'withdrawal', 'pricePending'];
    if (!copy || required.some(k => typeof copy[k] !== 'string' || !copy[k].trim() || copy[k].includes('【待填'))) {
      throw new Error('Android 付費文案尚未填妥');
    }
    return true;
  }

  function platformEnabled(config, platform) {
    // 這一版只有 iOS 購買實作。Android 文案欄位是預留，不能啟動計費。
    return platform === 'ios' && (!config.platformEnabled || config.platformEnabled.ios === true);
  }

  function paywallModel({ config, storeProducts, native, online, platform }) {
    const target = platform || (native ? 'ios' : 'web');
    const isApple = target === 'ios';
    const enabled = platformEnabled(config, target);
    const platformCopy = isApple ? config.copy : (config.copy.android || {});
    const configured = isConfigured(config);
    const monthlyPrice = storeProducts && storeProducts.monthly && storeProducts.monthly.priceString || '';
    const aiMonthlyPrice = storeProducts && storeProducts.aiMonthly && storeProducts.aiMonthly.priceString || '';
    const lifetimePrice = storeProducts && storeProducts.lifetime && storeProducts.lifetime.priceString || '';
    const aiSpec = config.products.aiMonthly || null;
    const aiEnabled = !!(config.aiQa && config.aiQa.enabled);
    const priceReady = !!(monthlyPrice || lifetimePrice);
    const on = online !== false;
    let unavailable = '';
    if (!configured) unavailable = config.copy.unavailable;
    else if (!native) unavailable = config.copy.webOnly;
    else if (!enabled) unavailable = config.copy.unavailable;
    else if (!on) unavailable = config.copy.offline;
    else if (!priceReady) unavailable = config.copy.productsFailed;
    const purchaseVisible = !!(configured && native && enabled);
    return {
      configured,
      platform: target,
      isApple,
      native: !!native,
      online: on,
      unavailable,
      purchaseVisible,
      purchaseDisabled: !(purchaseVisible && on && priceReady),
      restoreVisible: true,
      restoreDisabled: !(configured && native && enabled && on),
      monthly: {
        title: config.products.monthly.title,
        periodLabel: config.products.monthly.periodLabel,
        priceString: monthlyPrice,
        includes: config.products.monthly.includes.slice(),
        productId: config.products.monthly.productId
      },
      aiMonthly: aiSpec ? {
        title: aiSpec.title,
        periodLabel: aiSpec.periodLabel,
        priceString: aiMonthlyPrice,
        includes: aiSpec.includes.slice(),
        productId: aiSpec.productId,
        enabled: aiEnabled,
        comingSoonCopy: config.copy.aiTierComingSoon || ''
      } : null,
      lifetime: {
        title: config.products.lifetime.title,
        periodLabel: config.products.lifetime.periodLabel,
        priceString: lifetimePrice,
        includes: config.products.lifetime.includes.slice(),
        productId: config.products.lifetime.productId
      },
      links: {
        terms: config.links.terms,
        privacy: config.links.privacy,
        manageSubscriptions: config.links.manageSubscriptions
      },
      copy: {
        autoRenew: platformCopy.autoRenew || '',
        cancel: platformCopy.cancel || '',
        lifetimeNote: platformCopy.lifetimeNote || '',
        withdrawal: platformCopy.withdrawal || '',
        pricePending: platformCopy.pricePending || (isApple ? config.copy.pricePending : config.copy.unavailable),
        reportDisclaimer: config.copy.reportDisclaimer,
        previewDisclaimer: config.copy.previewDisclaimer
      },
      supportEmail: config.supportEmail
    };
  }

  function feedback(status, config) {
    const copy = (config && config.copy) || {};
    if (status === 'cancelled' || status === 'success') return '';
    if (status === 'pending') return copy.pending || '';
    if (status === 'network') return copy.offline || '';
    if (status === 'unavailable') return copy.unavailable || '';
    if (status === 'restored') return copy.restored || '';
    if (status === 'empty') return copy.restoreEmpty || '';
    if (status === 'failed') return copy.failed || '';
    return '';
  }

  function createPurchaseController({ config, bridge, storage, env }) {
    let customerInfo = null;
    let packages = { monthly: null, lifetime: null };
    const ns = env && env.namespace ? '.' + env.namespace : '';
    const cacheKey = 'zwbz.pair.access' + ns;

    function persist(access) {
      try {
        storage.setItem(cacheKey, JSON.stringify({
          plus: !!access.plus,
          monthly: !!access.monthly,
          lifetime: !!access.lifetime, aiQaRevoked: !!access.aiQaRevoked
        }));
      } catch (e) { /* 快取寫不進去仍可用記憶體中的結果 */ }
    }

    function readCache() {
      try {
        const raw = storage.getItem(cacheKey);
        if (!raw) return emptyAccess();
        const c = JSON.parse(raw);
        if (!c || typeof c !== 'object') return emptyAccess();
        return { plus: !!c.plus, monthly: !!c.monthly, lifetime: !!c.lifetime, aiQaRevoked: !!c.aiQaRevoked };
      } catch (e) { return emptyAccess(); }
    }

    function currentAccess() {
      if (customerInfo) return resolveAccess(customerInfo, config);
      return readCache();
    }

    function enabled() { return platformEnabled(config, (env && env.platform) || (env && env.native ? 'ios' : 'web')); }

    function snapshot() {
      return {
        access: currentAccess(),
        appUserID: customerInfo && customerInfo.originalAppUserId || '',
        configured: isConfigured(config),
        native: !!(env && env.native),
        online: !env || env.online !== false,
        packages
      };
    }

    function remember(info) {
      customerInfo = info || null;
      persist(currentAccess());
    }

    async function init() {
      if (!env || !env.native || !enabled() || !isConfigured(config) || !isUsableKey(env.apiKey)) return snapshot();
      try {
        await bridge.configure({ apiKey: env.apiKey });
        remember(await bridge.getCustomerInfo());
      } catch (e) { /* 維持上次快取，不阻斷啟動 */ }
      return snapshot();
    }

    async function loadOfferings() {
      packages = { monthly: null, lifetime: null };
      if (!env || !env.native || !enabled() || !isConfigured(config)) return packages;
      try {
        const offerings = await bridge.getOfferings();
        const monthlyPkg = pickPackage(offerings, config, 'monthly');
        const lifetimePkg = pickPackage(offerings, config, 'lifetime');
        packages = {
          monthly: priceOf(monthlyPkg) ? { priceString: priceOf(monthlyPkg) } : null,
          lifetime: priceOf(lifetimePkg) ? { priceString: priceOf(lifetimePkg) } : null
        };
      } catch (e) { packages = { monthly: null, lifetime: null }; }
      return packages;
    }

    async function purchase(which) {
      if (!env || env.online === false) return { status: 'network', access: currentAccess() };
      if (!env.native || !enabled() || !isConfigured(config)) return { status: 'unavailable', access: currentAccess() };
      try {
        const offerings = await bridge.getOfferings();
        const pkg = pickPackage(offerings, config, which);
        if (!pkg) return { status: 'unavailable', access: currentAccess() };
        const result = await bridge.purchasePackage(pkg);
        remember(result && (result.customerInfo || result));
        return { status: 'success', access: currentAccess() };
      } catch (err) {
        const status = classifyPurchaseError(err);
        return { status, access: currentAccess() };
      }
    }

    async function restore() {
      if (!env || !env.native || !enabled() || !isConfigured(config)) return { status: 'unavailable', access: currentAccess() };
      if (env.online === false) return { status: 'network', access: currentAccess() };
      try {
        const info = await bridge.restorePurchases();
        remember(info && (info.customerInfo || info));
        const access = currentAccess();
        return { status: access.plus ? 'restored' : 'empty', access };
      } catch (err) {
        return { status: classifyPurchaseError(err), access: currentAccess() };
      }
    }

    function paywall() {
      return paywallModel({
        config,
        storeProducts: packages,
        native: !!(env && env.native),
        online: !env || env.online !== false,
        platform: env && env.platform
      });
    }

    return { init, snapshot, updateCustomerInfo: remember, loadOfferings, purchase, restore, paywall, feedback: (status) => feedback(status, config) };
  }

  return {
    isUsableKey, isConfigured, resolveAccess, classifyPurchaseError,
    pickPackage, paywallModel, feedback, createPurchaseController, emptyAccess, validatePlatformCopy, platformEnabled
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PurchasesCore;
