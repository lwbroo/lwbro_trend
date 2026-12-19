/*
 * 把鎖定版本的排盤函式庫複製進 vendor/，讓 App build 與本機頁面不靠 CDN。
 * lunar-javascript 1.7.7、iztro 2.5.8，皆 MIT。授權全文一併複製。
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const vendor = path.join(root, 'vendor');

const files = [
  ['node_modules/lunar-javascript/lunar.js', 'lunar.js'],
  ['node_modules/lunar-javascript/LICENSE', 'lunar.LICENSE'],
  ['node_modules/iztro/dist/iztro.min.js', 'iztro.min.js'],
  ['node_modules/iztro/LICENSE', 'iztro.LICENSE']
];

if (!fs.existsSync(vendor)) fs.mkdirSync(vendor);

for (const [fromRel, name] of files) {
  const from = path.join(root, fromRel);
  if (!fs.existsSync(from)) {
    console.error('Missing ' + fromRel + '. Run npm ci before building.');
    process.exit(1);
  }
  fs.copyFileSync(from, path.join(vendor, name));
}

const lunar = fs.statSync(path.join(vendor, 'lunar.js')).size;
const iztro = fs.statSync(path.join(vendor, 'iztro.min.js')).size;
if (lunar < 50000 || iztro < 50000) {
  console.error('Vendored chart libraries look truncated.');
  process.exit(1);
}
console.log('Vendored lunar.js and iztro.min.js for offline app builds.');
