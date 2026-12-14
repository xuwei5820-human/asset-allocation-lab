# 實況主角色 Q 版｜Gemini 生圖提示詞 v0.1

- 建立：2026-12-14。對象：統神、國動、超負荷、羅傑（使用者 2026-12-13 要求加入的路邊 NPC）。
- 改用 Gemini 的原因：Hugging Face Z-Image-Turbo 只能用文字生圖、抓不到本人特徵，且 ZeroGPU 每日額度用完（見 `實況主NPC_HuggingFace提示詞_v0.1.md`）。
- 做法、附圖與安全原則照 `路邊真人角色Q版_Gemini提示詞_v0.1.md` 第 0 節；第 1 節的共用段落已併進下面每一段，**每位整段複製一次即可**，畫風與前三位一致。
- 統神已有一張 HF 草稿（`asset/characters/npc/_new/tongshen.webp`），但畫風和前三位不同，建議也用 Gemini 重做。

**附圖**（每段都要附兩張）
- `asset/characters/william/turnaround.jpeg`：身體比例與畫風參考。
- 該人物 1 張公開場合的正面照：只用來抓臉部特徵（髮型、眼鏡、臉型）。

## 各角色提示詞（已含共用段落，整段複製）

> 只描述衣著，長相交給參考照片。統神、國動體型較壯，共用段落已規定不誇大體重，請保留。

### 統神

```text
Attached: (1) a character turnaround sheet for body proportions and drawing style, (2) a public reference photo of a Taiwanese gaming live streamer. Create a big-head chibi version of the person in photo (2), in the same illustration series as (1). Outfit: black vest over a plain white long-sleeve shirt, dark trousers, dark shoes.

Style and safety rules (must follow):
- Friendly, respectful chibi caricature for a school project. Big head (about 1.6 times normal size, bobblehead look) on the small body of the attached character turnaround. Warm smile, relaxed posture.
- Capture only general, recognizable features from the attached face photo (hairstyle, hair color, glasses, face shape). Do NOT exaggerate or mock any facial or body feature, age, or weight.
- Empty hands except the waving hand. NO props, NO signs, NO speech bubbles, NO charts.
- NO flags, NO emblems, NO campaign hats or slogans, NO party colors, NO channel, show, media or company logos.
- Flat vector cartoon only, not photorealistic.

Layout: ONE full-body figure, front view, friendly wave with one hand raised, centered on a pure white background (#FFFFFF), square 1:1 canvas, generous white space around the figure. NO ground shadow, NO floor line, NO frame.

Crisp flat blue corporate vector illustration style, same as the attached turnaround: clean dark-navy outlines (#0F2942) of even weight, flat fills with one simple cel-shade tone. Color palette limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF, plus natural skin tone and the person's natural hair color. NO text, NO letters, NO numbers, NO logos, NO watermarks.
```


**若一段式不像，或兩步式比例怪，改用下面兩步**（同國動、羅傑做法）

第 1 步：只附 2–3 張統神正面照，貼國動段落的「第 1 步」提示詞（不用改字）。

第 2 步：同一對話接著貼，附 William 三視圖：

```text
Now make a full-body big-head chibi of the SAME character. Reuse the head you just drew EXACTLY (same face, same hair) — do not redraw or beautify the face. PROPORTIONS (strict): total height = 2.5 head-heights (head 1, torso 0.8, legs 0.7). Shoulders about as wide as the head; for a heavier build make the torso rounder and wider, not taller. The head must sit naturally on the shoulders with a short neck, scaled to match the body, never pasted on like a sticker. Hands and feet small and rounded. Match the head-to-body ratio and line weight of the attached turnaround exactly. Use the attached turnaround only for body proportions and line style, NOT for the face. Outfit: black vest over a plain white long-sleeve shirt, dark trousers, dark shoes; keep his real, heavier build. Front view, friendly wave with one hand raised, centered on a pure white background (#FFFFFF), square 1:1 canvas, generous white space, NO ground shadow, NO frame. Flat vector cartoon with clean dark outlines, natural realistic colors. NO text, NO letters, NO numbers, NO logos.
```

### 國動

**第 1 步：臉部肖像**（只附該人物 2–3 張清楚正面照，不附 William 三視圖）

```text
Attached are 2–3 public photos of the same real person, a Taiwanese gaming live streamer. Redraw HIS FACE as a flat vector cartoon portrait (head and shoulders, front view, pure white background). This is a tracing-style conversion, not a reinterpretation: keep his exact face shape, jaw, eye shape and size, eyebrows, nose, mouth, ears, hairline and hairstyle, including his glasses exactly as in the photos. Only simplify the shading into flat cel shading with clean dark outlines. Use his typical expression from the photos. Good-natured, not ugly, not mocking. NO text, NO logos, not photorealistic.
```

**第 2 步：全身 Q 版**（在同一個對話接著貼，並附上 William 三視圖）

```text
Now make a full-body big-head chibi of the SAME character. Reuse the head you just drew EXACTLY (same face, same hair, same glasses) — do not redraw or beautify the face. PROPORTIONS (strict): total height = 2.5 head-heights (head 1, torso 0.8, legs 0.7). Shoulders about as wide as the head; for a heavier build make the torso rounder and wider, not taller. The head must sit naturally on the shoulders with a short neck, scaled to match the body, never pasted on like a sticker. Hands and feet small and rounded. Match the head-to-body ratio and line weight of the attached turnaround exactly. Use the attached turnaround only for body proportions and line style, NOT for the face. Outfit: plain navy t-shirt, dark shorts, white sneakers; keep his real, heavier build. Front view, friendly wave with one hand raised, centered on a pure white background (#FFFFFF), square 1:1 canvas, generous white space, NO ground shadow, NO frame. Flat vector cartoon with clean dark outlines, natural realistic colors. NO text, NO letters, NO numbers, NO logos.
```

### 超負荷

```text
Attached: (1) a character turnaround sheet for body proportions and drawing style, (2) a public reference photo of a Taiwanese gaming live streamer. Create a big-head chibi version of the person in photo (2), in the same illustration series as (1). Outfit: a zip-up school sports track jacket in black, grey and bright orange (black shoulders and upper chest, a bright orange band across the chest and orange side panels down the sleeves, grey lower body, thin white piping), NO school emblem or text on it; dark track pants, white sneakers. Color exception for this character only: the jacket may use black, mid grey and bright orange #F26B1D in addition to the palette listed below.

Style and safety rules (must follow):
- Friendly, respectful chibi caricature for a school project. Big head (about 1.6 times normal size, bobblehead look) on the small body of the attached character turnaround. Warm smile, relaxed posture.
- Capture only general, recognizable features from the attached face photo (hairstyle, hair color, glasses, face shape). Do NOT exaggerate or mock any facial or body feature, age, or weight.
- Empty hands except the waving hand. NO props, NO signs, NO speech bubbles, NO charts.
- NO flags, NO emblems, NO campaign hats or slogans, NO party colors, NO channel, show, media or company logos.
- Flat vector cartoon only, not photorealistic.

Layout: ONE full-body figure, front view, friendly wave with one hand raised, centered on a pure white background (#FFFFFF), square 1:1 canvas, generous white space around the figure. NO ground shadow, NO floor line, NO frame.

Crisp flat blue corporate vector illustration style, same as the attached turnaround: clean dark-navy outlines (#0F2942) of even weight, flat fills with one simple cel-shade tone. Color palette limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF, plus natural skin tone and the person's natural hair color. NO text, NO letters, NO numbers, NO logos, NO watermarks.
```

### 羅傑

**第 1 步：臉部肖像**（只附該人物 2–3 張清楚正面照，不附 William 三視圖）

```text
Attached are 2–3 public photos of the same real person, a Taiwanese gaming live streamer. Redraw HIS FACE as a flat vector cartoon portrait (head and shoulders, front view, pure white background). This is a tracing-style conversion, not a reinterpretation: keep his exact face shape, jaw, eye shape and size, eyebrows, nose, mouth, ears, hairline and hairstyle. Only simplify the shading into flat cel shading with clean dark outlines. Use his typical expression from the photos. Good-natured, not ugly, not mocking. NO text, NO logos, not photorealistic.
```

**第 2 步：全身 Q 版**（在同一個對話接著貼，並附上 William 三視圖）

```text
Now make a full-body big-head chibi of the SAME character. Reuse the head you just drew EXACTLY (same face, same hair) — do not redraw or beautify the face. PROPORTIONS (strict): total height = 2.5 head-heights (head 1, torso 0.8, legs 0.7). Shoulders about as wide as the head; for a heavier build make the torso rounder and wider, not taller. The head must sit naturally on the shoulders with a short neck, scaled to match the body, never pasted on like a sticker. Hands and feet small and rounded. Match the head-to-body ratio and line weight of the attached turnaround exactly. Use the attached turnaround only for body proportions and line style, NOT for the face. Outfit: plain white t-shirt, dark track pants, white sneakers; keep his real, slim build. Front view, friendly wave with one hand raised, centered on a pure white background (#FFFFFF), square 1:1 canvas, generous white space, NO ground shadow, NO frame. Flat vector cartoon with clean dark outlines, natural realistic colors. NO text, NO letters, NO numbers, NO logos.
```

## 檔名與交付

- 存成 `asset/characters/npc/{tongshen,guodong,chaofuhe,roger}.png`，Gemini 原圖也保留。
- 交給 Claude 去背、裁切、高 512px 轉 WebP（`web/img/characters/npc/`），再接進 `web/js/journey-3d.js` 的 `NPCS`；名牌只放名字。

## 待決（暫定）

- **台詞**：暫定每人兩句，由使用者指定；若由 Claude 擬，寫成虛構台詞，不當作本人原話。
- **超負荷**：2021 年有酒後不當碰觸的指控（本人已道歉），網站與 repo 公開，是否放入由使用者決定（暫定放）。
- **超負荷外套**：依使用者要求用莊敬高職運動外套的配色（黑、灰、亮橘；依 Bing 圖片中二手拍賣的外套照片判斷，非學校公告），不畫校徽與文字。
- **國動像度（2026-12-14）**：第一版產生圖不像（沒眼鏡、頭髮波浪旁分、有鬍渣，衣服還是統神的背心），提示詞改為明寫眼鏡、齊瀏海、圓臉、無鬍渣，並說明三視圖只當畫風參考。
- **羅傑像度（2026-12-14）**：第一版產生圖也不像，提示詞改為明寫瘦長臉、尖下巴、短黑髮瀏海、單眼皮、無眼鏡無鬍渣。
- **國動、羅傑放寬保護（2026-12-14，使用者要求）**：兩人照第二版仍沒辨識度，這兩段改用「像度優先」規則：拿掉「只抓大略特徵、不可誇大」與藍色限定配色，允許臉部更多細節、溫和誇大 1–2 個招牌特徵、用本人常見表情；保留不醜化不嘲諷、無文字標誌、非寫實照片風。其他兩位仍用原規則。
- **國動、羅傑第三版（2026-12-14）**：第二版仍沒辨識度。對照公開照片後發現 Claude 先前寫的文字特徵有誤（國動近照是頭髮往上梳、露額頭，不是齊瀏海；羅傑是短刺髮、粗眉、輪廓較方，不是尖下巴），文字和照片衝突時 Gemini 會照文字畫。第三版拿掉文字五官描述，改成兩步：先只用照片描出臉部肖像，再在同一對話套 Q 版身體。
- **比例（2026-12-14）**：使用者反映統神加上身體後比例怪；第 2 步加入明確比例（總高 2.5 頭身、肩寬約等於頭寬、壯的人加寬不加高、頭要接在肩上不能像貼紙），統神也補兩步式。
- **位置**：四人放在哪幾站附近，暫定圖做好後再排。
