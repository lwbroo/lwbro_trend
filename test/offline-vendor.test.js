const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const root = path.join(__dirname, '..');

test('排盤函式庫在 vendor，頁面先載本地檔', () => {
  const lunar = fs.readFileSync(path.join(root, 'vendor/lunar.js'));
  const iztro = fs.readFileSync(path.join(root, 'vendor/iztro.min.js'));
  assert.ok(lunar.length > 50000);
  assert.ok(iztro.length > 50000);
  const lunarLicense = fs.readFileSync(path.join(root, 'vendor/lunar.LICENSE'), 'utf8');
  const iztroLicense = fs.readFileSync(path.join(root, 'vendor/iztro.LICENSE'), 'utf8');
  assert.match(lunarLicense, /MIT/);
  assert.match(lunarLicense, /6tail/);
  assert.match(iztroLicense, /MIT/);
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const lunarPos = html.indexOf("vendor/lunar.js");
  const cdnPos = html.indexOf('cdn.jsdelivr.net/npm/lunar-javascript');
  assert.ok(lunarPos > 0 && cdnPos > lunarPos);
  assert.ok(html.indexOf('vendor/iztro.min.js') < html.indexOf('cdn.jsdelivr.net/npm/iztro'));
});

test('金鑰格式錯誤時建置以非 0 結束', () => {
  const bad = spawnSync(process.execPath, ['scripts/apply-iap-keys.js'], {
    cwd: root,
    env: { ...process.env, ZWBZ_REVENUECAT_IOS_PUBLIC_SDK_KEY: 'not a key', ZWBZ_REVENUECAT_ANDROID_PUBLIC_SDK_KEY: '' }
  });
  assert.notEqual(bad.status, 0);
  const ok = spawnSync(process.execPath, ['scripts/apply-iap-keys.js'], {
    cwd: root,
    env: { ...process.env, ZWBZ_REVENUECAT_IOS_PUBLIC_SDK_KEY: '', ZWBZ_REVENUECAT_ANDROID_PUBLIC_SDK_KEY: '' }
  });
  assert.equal(ok.status, 0);
});
