# vendor — 排盤引擎函式庫（隨 App 打包）

`lunar.js`（lunar-javascript 1.7.7）與 `iztro.min.js`（iztro 2.5.8）已放在這個資料夾，
並納入版控。`index.html` 先載這兩個本地檔，CDN 只在檔案遺失時才當備援。
Capacitor 建置（`npm run sync`）會把它們複製進 App，離線也能排盤。

授權全文：

- `lunar.LICENSE` — MIT，Copyright (c) 2018 6tail
- `iztro.LICENSE` — MIT，Copyright (c) 2023 All Contributors

設定頁「開放原始碼授權」也有同一份 MIT 全文。

若要從鎖定的 npm 套件重拷：

```bash
npm ci
node scripts/copy-vendor.js
```
