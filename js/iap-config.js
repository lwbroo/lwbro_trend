/*
 * iap-config.js — 合盤付費的單一設定。
 * 畫面只讀這裡的 product id、entitlement、offering、連結與文案，不寫死價格。
 * 實際顯示價格用 StoreKit 的 priceString。referencePriceTwd 只給上架時對照，畫面不得讀它。
 *
 * 公開 SDK 金鑰不要寫進這個檔案（repo 是公開的）。
 * 建置 www 時由環境變數注入（只改 www 複本，不改原始碼）：
 *   ZWBZ_REVENUECAT_IOS_PUBLIC_SDK_KEY
 *   ZWBZ_REVENUECAT_ANDROID_PUBLIC_SDK_KEY
 * 未注入時 apiKeys 維持空字串，購買流程顯示「尚未開放購買」。
 */
const IapConfig = {
  entitlementId: 'ziweibazi_plus',
  offeringId: 'default',
  platformEnabled: { ios: true, android: false },
  subscriptionGroup: 'ziweibazi_plus',
  products: {
    monthly: {
      productId: 'com.lwbroo.ziweibazi.plus.monthly',
      packageIdentifier: '$rc_monthly',
      type: 'auto-renewable',
      title: '合盤 Plus 月訂',
      periodLabel: '1 個月',
      periodIso: 'P1M',
      referencePriceTwd: 99,
      maxProfiles: 100,
      get includes() { return [
        '儲存最多 ' + IapConfig.plusLimit.value + ' 位個人與合盤檔案（含本人）',
        '合盤配對完整報告不限次數',
        '匯出圖片與 PDF',
        '12 個月詳細檢視',
        '本月雙人流月卡與本月留意',
        '每月月柱更換後，這裡會更新'
      ]; }
    },
    aiMonthly: {
      productId: 'com.lwbroo.ziweibazi.ai.monthly',
      packageIdentifier: '$rc_ai_monthly',
      type: 'auto-renewable',
      title: 'AI 進階月訂',
      periodLabel: '1 個月',
      periodIso: 'P1M',
      referencePriceTwd: 199,
      maxProfiles: 100,
      get includes() {
        const base = ['包含合盤 Plus 全部功能（最多 ' + IapConfig.plusLimit.value + ' 位檔案與合盤配對）'];
        if (IapConfig.aiQa.enabled) {
          base.push('AI 問答（每月 ' + IapConfig.aiQa.monthlyQuota + ' 次）');
        } else {
          base.push('AI 問答功能目前尚未啟用，開放後另行公告');
        }
        return base;
      }
    },
    lifetime: {
      productId: 'com.lwbroo.ziweibazi.plus.lifetime',
      packageIdentifier: '$rc_lifetime',
      type: 'non-consumable',
      title: '合盤 Plus 買斷',
      periodLabel: '一次性買斷',
      referencePriceTwd: 599,
      maxProfiles: 100,
      includes: [
        '合盤完整報告不限次數',
        '儲存最多 100 位檔案（含本人）',
        '匯出圖片與 PDF',
        '12 個月簡表'
      ]
    }
  },
  links: {
    terms: 'terms.html',
    privacy: 'privacy.html',
    manageSubscriptions: 'https://apps.apple.com/account/subscriptions'
  },
  supportEmail: 'kurt.chiang@gmail.com',
  planFeatures: {
    aiQa: ['monthly'], report: ['monthly', 'lifetime'], monthsSummary: ['monthly', 'lifetime'],
    monthsDetail: ['monthly'], monthCard: ['monthly'], newMonthBadge: ['monthly'], export: ['monthly', 'lifetime']
  },
  aiQa: { enabled: false, monthlyQuota: 300, questionMaxChars: 200 },
  showMonthUpsellForLifetime: false,
  pair: {
    relationTypes: [
      { id: 'general', label: '未指定' }, { id: 'romantic', label: '戀人' },
      { id: 'friend', label: '朋友' }, { id: 'family', label: '家人' }, { id: 'work', label: '同事／事業夥伴' }
    ]
  },
  freeLimit: { value: 3, countsSelf: true },
  get freePersonLimit() { return this.freeLimit.value; },
  plusLimit: { value: 100, countsSelf: true },
  get plusPersonLimit() { return this.plusLimit.value; },
  lateZi: {
    defaultMode: 'same-day',
    alignZiwei: false,
    modes: [
      { id: 'same-day', label: '23:00–23:59 的日柱算當天（預設，與目前排盤相同）' },
      { id: 'next-day', label: '23:00–23:59 的日柱算次日' }
    ]
  },
  apiKeys: {
    ios: '',
    android: ''
  },
  copy: {
    // Android 對應 iOS 欄位；填妥且人工確認前維持停用。
    android: { autoRenew: '', cancel: '', lifetimeNote: '', withdrawal: '', pricePending: '' },
    autoRenew: '這是每月自動續訂。訂閱期長為 1 個月。費用會向你的 Apple ID 收取。除非你在本期結束至少 24 小時前關閉自動續訂，否則會自動續訂；續訂費會在本期結束前 24 小時內收取。',
    cancel: '取消方式：開啟 iPhone「設定」，點最上方的姓名，進入「訂閱項目」，選擇這項訂閱後取消。也可以開啟下方的 Apple 訂閱管理頁。取消後仍可使用到本期結束。',
    lifetimeNote: '買斷為一次性購買，不會自動續訂，也不會每月扣款。',
    withdrawal: '數位內容於購買成功後立即在這台裝置提供。這類立即提供的數位內容，可能不適用七日鑑賞期（實際是否適用，以主管機關與 Apple 的規定為準）。',
    pricePending: '價格由 App Store 顯示',
    aiTierComingSoon: '目前尚未啟用（AI 功能關閉中，暫不提供購買）',
    unavailable: '尚未開放購買',
    webOnly: '請在 App 內購買',
    offline: '目前沒有網路，購買暫停使用',
    productsFailed: '商品暫時無法載入',
    pending: '等待核准。家長或帳戶持有人核准後，重新打開 App 會更新購買狀態。',
    failed: '購買沒有完成，請稍後再試。',
    restored: '已還原合盤 Plus。',
    restoreEmpty: '找不到可還原的購買。',
    previewDisclaimer: '僅供參考與聊天話題，不代表預測。',
    reportDisclaimer: '本報告依傳統八字規則整理，僅供自我觀察與娛樂參考，不構成醫療、財務、法律或感情決策的建議。不同流派算法有差異。'
  }
};

if (typeof module !== 'undefined' && module.exports) module.exports = IapConfig;
