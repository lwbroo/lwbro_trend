# 1.2 紫微跨盤設計備忘

本文件只記錄後續方向；紫微跨盤不在本輪範圍，尚未實作。
本版仍只整理八字關係，PairCopy.rulesLine 的範圍說明保持不變。

## 目標

將兩張紫微盤依地支位置交疊，整理甲的命宮、夫妻宮與乙的主星位置。
四化飛入的宮位可作為候選方向，先定義「由哪個天干、飛到哪顆星」的規則。
輸出維持類別與傾向描述，不產生相容數值或關係去留結論。

## 已調查的本機資料來源

來源為 Engine.ziweiNatal(profile) 回傳的 iztro 2.5.8 astrolabe。
以下欄位已用 vendor/iztro.min.js 與虛構日期在本機檢查：

| 資料 | 可用欄位 | 後續用途 |
| --- | --- | --- |
| 命盤位置 | earthlyBranchOfSoulPalace、earthlyBranchOfBodyPalace | 命宮與身宮定位 |
| 十二宮 | palaces[].index、name、heavenlyStem、earthlyBranch | 用地支建立兩盤位置對照 |
| 宮位標記 | isBodyPalace、isOriginalPalace | 區分身宮及來因宮標記 |
| 星曜 | majorStars、minorStars、adjectiveStars | 依星名與所在宮位整理 |
| 星曜屬性 | name、type、scope；部分有 brightness、mutagen | 名稱、層級及本命四化分類 |
| 日期資料 | rawDates.lunarDate、rawDates.chineseDate | 只在引擎內使用，不放報告 |
| 流運 | horoscope(date) 的 decadal、yearly、monthly、daily | 如另立時運票才採用 |
| 流運四化 | 各層 mutagen，依祿、權、科、忌次序列星名 | 先對應星名，再尋找宮位 |

本命星曜的 mutagen 是附在星上的分類，不可直接等同「跨盤飛入」。
宮干飛化規則與方向仍待審稿者定義；勿由相同星名推論已完成飛化。
palaces[].index 是函式庫位置索引，兩盤交疊應比對 earthlyBranch。
星曜可能沒有 brightness 或 mutagen，讀取時需允許缺值。

## 規則與審稿

沿用 T5 的 JSON 單一規則來源、規則版本及「未審」標記。
新增規則需包含穩定 id、when、text、reviewed:false、note。
命宮／夫妻宮與四化的解讀流派差異較大，需先決定採用的流派。
晚子時沿用 lateZi.alignZiwei 旗標；預設仍關閉，不另增使用者入口。
先建立虛構盤例與欄位特性測試，再由審稿者確認規則與語句。

## 隱私與內容邊界

運算與資料全在裝置；不發網路請求，不加分析 SDK。
對方資料不進 Store.exportJSON 或 GitHub Gist 同步。
若新增本機鍵，須加入 PairStore.dump、clearAllPairData 與 Store.clearAll。
正式實作前不把跨盤資料加入目前 PNG／PDF 匯出，也不放進同步。
不顯示原始生辰，不因跨盤改變目前八字五級分類。

## 商品分層待決（Q8）

可選：Plus 月訂與買斷皆含、僅月訂、或另設商品。
此文件不選定方案，不建立商品，不新增付費入口。
由 Kurt 決定後另立工單，附規則審稿、隱私與驗收要求。
