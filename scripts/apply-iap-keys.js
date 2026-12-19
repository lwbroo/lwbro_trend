/*
 * 只在建置出的 www 複本寫入 RevenueCat 公開 SDK 金鑰。
 * 不修改原始碼，也不把金鑰印到 log。
 * 環境變數：
 *   ZWBZ_REVENUECAT_IOS_PUBLIC_SDK_KEY
 *   ZWBZ_REVENUECAT_ANDROID_PUBLIC_SDK_KEY
 */
const fs = require('fs');
const path = require('path');

const file = path.join(__dirname, '..', 'www', 'js', 'iap-config.js');

const ios = process.env.ZWBZ_REVENUECAT_IOS_PUBLIC_SDK_KEY || '';
const android = process.env.ZWBZ_REVENUECAT_ANDROID_PUBLIC_SDK_KEY || '';

function acceptable(key) {
  return key === '' || /^[A-Za-z0-9_]{12,80}$/.test(key);
}

if (!acceptable(ios) || !acceptable(android)) {
  console.error('IAP key format rejected. Refusing to finish the www build.');
  process.exit(1);
}

if (!fs.existsSync(file)) process.exit(0);

let src = fs.readFileSync(file, 'utf8');
if (ios) src = src.replace(/ios:\s*''/, "ios: '" + ios + "'");
if (android) src = src.replace(/android:\s*''/, "android: '" + android + "'");
fs.writeFileSync(file, src);
if (ios || android) console.log('Applied RevenueCat public SDK keys to www build only.');
