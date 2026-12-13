# 路邊真人角色 Q 版｜Gemini 生圖提示詞 v0.1

- 建立：2026-12-13（依 D-2026-12-13-07：路邊角色改回謝孟恭、游庭澔、Trump 的 Q 版大頭小人）
- 取代 `人生旅程小人與插圖_Gemini提示詞_v0.2.md` 第 6 節（虛構角色）。v0.2 其他節不變。
- 原則：**以最低風險的方式呈現真人**，做法見第 0 節。

## 0. 安全做法（每張都適用）

1. **只做友善、中性的 Q 版**：大頭小人、笑著揮手。不誇大或醜化五官、身材、年齡，不做嘲諷表情。
2. **不替本人表態**：手上不拿任何道具、標語、圖表，也不放對話框，避免看起來像本人在推薦、背書或發表主張。
3. **不放政治與商業符號**：不畫國旗、黨徽、競選帽與競選口號、政黨代表色，也不畫頻道、節目、媒體或公司的標誌。
4. **不寫實**：一律扁平向量卡通，不做照片風，也不做可能被誤認成真實照片的圖。
5. **參考照片**：每次附 1 張你有權使用、公開場合拍攝的正面照，當成臉部特徵參考（髮型、眼鏡、臉型）。不要用私人照片或來路不明的照片。
6. **Gemini 拒絕生成真人時，不要改寫提示詞去繞過**。直接跟 Claude 說，改用備案：名牌換成真人名字，圖片沿用虛構角色。
7. 生成後自己檢查一次：看起來友善、沒有醜化，也沒有任何文字和符號。有問題就重生，不要用。

**附圖**（每段都要附兩張）
- `asset/characters/william/turnaround.jpeg`：身體比例與畫風參考。
- 該人物的 1 張正面參考照：只用來抓臉部特徵。

## 1. 共用段落（三段提示詞最後都接這一段）

```text
Style and safety rules (must follow):
- Friendly, respectful chibi caricature for a school project. Big head (about 1.6 times normal size, bobblehead look) on the small body of the attached character turnaround. Warm smile, relaxed posture.
- Capture only general, recognizable features from the attached face photo (hairstyle, hair color, glasses, face shape). Do NOT exaggerate or mock any facial or body feature, age, or weight.
- Empty hands except the waving hand. NO props, NO signs, NO speech bubbles, NO charts.
- NO flags, NO emblems, NO campaign hats or slogans, NO party colors, NO channel, show, media or company logos.
- Flat vector cartoon only, not photorealistic.

Layout: ONE full-body figure, front view, friendly wave with one hand raised, centered on a pure white background (#FFFFFF), square 1:1 canvas, generous white space around the figure. NO ground shadow, NO floor line, NO frame.

Crisp flat blue corporate vector illustration style, same as the attached turnaround: clean dark-navy outlines (#0F2942) of even weight, flat fills with one simple cel-shade tone. Color palette limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF, plus natural skin tone and the person's natural hair color. NO text, NO letters, NO numbers, NO logos, NO watermarks.
```

## 2. 各角色段落

> 只描述衣著。長相交給參考照片，不用文字形容五官，避免刻板化。

### 2-1 謝孟恭（起點附近）

```text
Attached: (1) a character turnaround sheet for body proportions and drawing style, (2) a public reference photo of a Taiwanese finance content creator. Create a big-head chibi version of the person in photo (2), in the same illustration series as (1). Outfit: navy blazer, plain white shirt, dark trousers, dark shoes.
```

### 2-2 游庭澔（第 6 站「買房或租屋」附近）

```text
Attached: (1) a character turnaround sheet for body proportions and drawing style, (2) a public reference photo of a Taiwanese finance journalist and TV host. Create a big-head chibi version of the person in photo (2), in the same illustration series as (1). Outfit: navy suit jacket, light blue shirt, dark trousers, dark shoes.
```

### 2-3 Trump（第 7 站「市場風暴」附近）

```text
Attached: (1) a character turnaround sheet for body proportions and drawing style, (2) a public reference photo of a well-known businessman and politician. Create a big-head chibi version of the person in photo (2), in the same illustration series as (1). Outfit: dark navy suit, plain white shirt, plain sky-blue tie (no red tie, no pins), dark shoes.
```

> Trump 這張刻意不用紅色領帶與徽章，避免看起來像特定陣營或競選造型。

## 3. 檔名與交付

- 存成 `asset/characters/npc/xie-menggong.png`、`you-tinghao.png`、`trump.png`，Gemini 原圖也保留。
- 交給 Claude 去背、轉 WebP（`web/img/characters/npc/`），再接進 `web/js/journey-3d.js` 的 `NPCS`。名牌只放名字（D-2026-12-13-07）。

## 4. 待決（暫定）

- **Trump 的位置（暫定維持原位）**：目前在「市場風暴」站附近，旁邊有戰機和坦克，看起來可能像在影射政治或戰爭。比較保守的做法是移到不靠近戰機坦克的路段（例如第 8 站「退休」前）。這不影響提示詞，可以圖做好後再決定。
