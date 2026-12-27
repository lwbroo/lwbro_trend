const test = require('node:test');
const assert = require('node:assert/strict');
const IapConfig = require('../js/iap-config.js');
const PurchasesCore = require('../js/purchases-core.js');
const PairStore = require('../js/pair-store.js');

const MONTHLY = IapConfig.products.monthly.productId;
const LIFETIME = IapConfig.products.lifetime.productId;

function memory() {
  const m = new Map();
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k)
  };
}

function withKeys(keys) {
  const copy = JSON.parse(JSON.stringify(IapConfig));
  copy.apiKeys = keys;
  return copy;
}

function info({ product, activeSub, entitlement }) {
  const entOn = entitlement !== false;
  const active = {};
  if (entOn && product) {
    active[IapConfig.entitlementId] = { productIdentifier: product };
  }
  return {
    entitlements: { active },
    activeSubscriptions: activeSub ? [product] : [],
    allPurchasedProductIdentifiers: product ? [product] : [],
    nonSubscriptionTransactions: product === LIFETIME ? [{ productIdentifier: product }] : []
  };
}

test('未設定金鑰時不視為已開放購買，也不丟出例外', async () => {
  const config = withKeys({ ios: '', android: '' });
  assert.equal(PurchasesCore.isConfigured(config), false);
  let called = false;
  const ctl = PurchasesCore.createPurchaseController({
    config,
    storage: memory(),
    env: { native: true, online: true, apiKey: '', namespace: 'empty' },
    bridge: {
      configure: async () => { called = true; },
      getCustomerInfo: async () => { called = true; return {}; },
      getOfferings: async () => { called = true; return {}; },
      purchasePackage: async () => { called = true; return {}; },
      restorePurchases: async () => { called = true; return {}; }
    }
  });
  const snap = await ctl.init();
  assert.equal(snap.access.plus, false);
  const bought = await ctl.purchase('monthly');
  assert.equal(bought.status, 'unavailable');
  assert.equal(called, false);
  const model = ctl.paywall();
  assert.equal(model.unavailable, '尚未開放購買');
  assert.equal(model.purchaseVisible, false);
  assert.equal(JSON.stringify(model).includes('69'), false);
  assert.equal(JSON.stringify(model).includes('599'), false);
});

test('月訂與買斷共用 entitlement，流月只跟有效月訂', () => {
  const monthly = PurchasesCore.resolveAccess(info({ product: MONTHLY, activeSub: true }), IapConfig);
  assert.deepEqual(monthly, { plus: true, monthly: true, lifetime: false });

  const lifetime = PurchasesCore.resolveAccess(info({ product: LIFETIME, activeSub: false }), IapConfig);
  assert.equal(lifetime.plus, true);
  assert.equal(lifetime.monthly, false);
  assert.equal(lifetime.lifetime, true);

  const both = PurchasesCore.resolveAccess({
    entitlements: { active: { [IapConfig.entitlementId]: { productIdentifier: MONTHLY } } },
    activeSubscriptions: [MONTHLY],
    allPurchasedProductIdentifiers: [MONTHLY, LIFETIME],
    nonSubscriptionTransactions: [{ productIdentifier: LIFETIME }]
  }, IapConfig);
  assert.equal(both.plus, true);
  assert.equal(both.monthly, true);
  assert.equal(both.lifetime, true);

  const refunded = PurchasesCore.resolveAccess({
    entitlements: { active: {} },
    activeSubscriptions: [],
    allPurchasedProductIdentifiers: [LIFETIME],
    nonSubscriptionTransactions: [{ productIdentifier: LIFETIME }]
  }, IapConfig);
  assert.deepEqual(refunded, { plus: false, monthly: false, lifetime: false });

  const other = PurchasesCore.resolveAccess({
    entitlements: { active: { other_entitlement: { productIdentifier: LIFETIME } } },
    activeSubscriptions: [],
    allPurchasedProductIdentifiers: [LIFETIME]
  }, IapConfig);
  assert.equal(other.plus, false);
});

test('購買取消不解鎖；等待核准不解鎖；成功與還原才解開', async () => {
  const config = withKeys({ ios: 'test_' + 'x'.repeat(20), android: '' });
  let infoState = info({ product: null, entitlement: false });
  const offerings = {
    current: {
      identifier: 'default',
      availablePackages: [
        { identifier: '$rc_monthly', product: { identifier: MONTHLY, priceString: '$2.99' } },
        { identifier: '$rc_lifetime', product: { identifier: LIFETIME, priceString: '$19.99' } }
      ]
    }
  };
  const ctl = PurchasesCore.createPurchaseController({
    config,
    storage: memory(),
    env: { native: true, online: true, apiKey: config.apiKeys.ios, namespace: 'buy' },
    bridge: {
      configure: async () => {},
      getCustomerInfo: async () => infoState,
      getOfferings: async () => offerings,
      purchasePackage: async (pkg) => {
        if (pkg.product.identifier === 'cancel') throw { code: '1', userCancelled: true };
        if (pkg.product.identifier === 'pending') throw { code: '20' };
        infoState = info({
          product: pkg.product.identifier,
          activeSub: pkg.product.identifier === MONTHLY
        });
        return { customerInfo: infoState };
      },
      restorePurchases: async () => infoState
    }
  });

  const cancelOfferings = {
    current: { availablePackages: [{ identifier: '$rc_monthly', product: { identifier: 'cancel', priceString: '$2.99' } }] }
  };
  ctl; // configured
  const cancelCtl = PurchasesCore.createPurchaseController({
    config,
    storage: memory(),
    env: { native: true, online: true, apiKey: config.apiKeys.ios, namespace: 'cancel' },
    bridge: {
      configure: async () => {},
      getCustomerInfo: async () => info({ product: null, entitlement: false }),
      getOfferings: async () => cancelOfferings,
      purchasePackage: async () => { throw { code: '1', userCancelled: true }; },
      restorePurchases: async () => info({ product: null, entitlement: false })
    }
  });
  const cancelled = await cancelCtl.purchase('monthly');
  assert.equal(cancelled.status, 'cancelled');
  assert.equal(cancelled.access.plus, false);
  assert.equal(cancelCtl.feedback('cancelled'), '');

  const pendingCtl = PurchasesCore.createPurchaseController({
    config,
    storage: memory(),
    env: { native: true, online: true, apiKey: config.apiKeys.ios, namespace: 'pending' },
    bridge: {
      configure: async () => {},
      getCustomerInfo: async () => info({ product: null, entitlement: false }),
      getOfferings: async () => offerings,
      purchasePackage: async () => { throw { code: '20' }; },
      restorePurchases: async () => info({ product: null, entitlement: false })
    }
  });
  const pending = await pendingCtl.purchase('monthly');
  assert.equal(pending.status, 'pending');
  assert.equal(pending.access.plus, false);
  assert.match(pendingCtl.feedback('pending'), /等待核准/);

  const bought = await ctl.purchase('lifetime');
  assert.equal(bought.status, 'success');
  assert.equal(bought.access.plus, true);
  assert.equal(bought.access.lifetime, true);
  assert.equal(bought.access.monthly, false);

  infoState = info({ product: null, entitlement: false });
  const restoredEmpty = await ctl.restore();
  assert.equal(restoredEmpty.status, 'empty');
  assert.equal(restoredEmpty.access.plus, false);

  infoState = info({ product: LIFETIME, activeSub: false });
  const restored = await ctl.restore();
  assert.equal(restored.status, 'restored');
  assert.equal(restored.access.plus, true);
  assert.equal(restored.access.lifetime, true);
  assert.equal(restored.access.monthly, false);

  await ctl.loadOfferings();
  const model = ctl.paywall();
  assert.equal(model.monthly.priceString, '$2.99');
  assert.equal(model.lifetime.priceString, '$19.99');
  assert.equal(JSON.stringify(model).includes('69'), false);
  assert.equal(model.purchaseDisabled, false);
  assert.match(model.copy.autoRenew, /自動續訂/);
  assert.match(model.copy.autoRenew, /24 小時/);
  assert.match(model.copy.cancel, /訂閱項目/);
});

test('網頁版與離線不會開啟購買', () => {
  const config = withKeys({ ios: 'test_' + 'x'.repeat(20), android: '' });
  const web = PurchasesCore.paywallModel({ config, storeProducts: null, native: false, online: true });
  assert.equal(web.unavailable, '請在 App 內購買');
  assert.equal(web.purchaseVisible, false);

  const offline = PurchasesCore.paywallModel({
    config,
    storeProducts: { monthly: { priceString: '$2.99' }, lifetime: null },
    native: true,
    online: false
  });
  assert.equal(offline.purchaseDisabled, true);
  assert.match(offline.unavailable, /沒有網路/);
});

test('買斷後檔案上限解除，免費仍然停在 3 位', () => {
  const config = withKeys({ ios: 'test_' + 'x'.repeat(20), android: '' });
  let access = { plus: false, monthly: false, lifetime: false };
  const storage = memory();
  const store = PairStore.create(storage, {
    namespace: 'gate',
    freeLimit: IapConfig.freePersonLimit,
    hasSelf: () => true,
    hasPlus: () => access.plus,
    now: new Date('2026-12-12T00:00:00'),
    validate: person => ({ ok: !!(person && person.birthDate) })
  });
  assert.equal(store.add({ birthDate: '1991-01-01', nickname: 'a' }).ok, true);
  assert.equal(store.add({ birthDate: '1992-01-01', nickname: 'b' }).ok, true);
  const blocked = store.add({ birthDate: '1993-01-01', nickname: 'c' });
  assert.equal(blocked.ok, false);
  assert.equal(blocked.code, 'limit');
  assert.equal(store.counterLabel(), '3 / 3');

  access = { plus: true, monthly: false, lifetime: true };
  assert.equal(store.add({ birthDate: '1993-01-01', nickname: 'c' }).ok, true);
  assert.match(store.counterLabel(), /4 \/ 100/);
});
