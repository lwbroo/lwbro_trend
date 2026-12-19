# 合盤規則審稿

`data/pair-rules.json` 是單一來源。請先保持 meta.reviewStatus 為 unreviewed 或 in_review，完成所有內容審查後才由人工改為 reviewed。程式產生的版本不代表已審。

- meta：schemaVersion 是結構版本；rulesVersion 是規則版本。school 記錄選用流派，reviewer 與 changelog 記錄審查備註與變更。公開 repo 請勿填私人聯絡資料。
- tables：六合、對立、三合、刑、害、天干五合與五行映射。hiddenWeights 為藏干權重，目前依序為本氣、中氣、餘氣；並非評分。
- gradeRules：依陣列順序比對 when，符合即停。level 只能是既有五級，不可改為總分。
- monthRules：依序挑選流月分類及留意句，when 的代碼須保持有效。不可用亂數。
- sentences：每句的 text 可改為繁中傾向語氣；types 是適用關係類型或通用 `*`。templates 包含舊版組句片段，修改需連同實際輸出確認。
- 每個規則與句子都有唯一 id、reviewed 與 note。未確認請維持 reviewed:false，人工確認才可改 true，note 可寫理由。

晚子時日柱算當日或次日、立春換年與藏干權重各流派有差異，需選定依據再改。紫微對齊旗標預設關。不要更動 id、when 代碼、五級文字、schemaVersion 與程式載入方式。不要加入生辰、姓名、金鑰、價格或外部網址。

每句建議不超過六十字，使用「傾向」「容易」「可以先」。刑與害須說明為傳統分類並給日常小動作。禁止分數、確定性結論與個人重大決策建議。

修改後執行 `npm run build:rules`、`npm test`，並提交 JSON 與產生檔。不要直接改 `js/pair-rules-data.js`。

`npm run check:rules-reviewed` 尚未審稿只警告；`npm run check:rules-reviewed -- --release` 尚未審稿則失敗。這個檢查尚未接入預設測試或 CI，正式啟用時點由產品負責人決定。
