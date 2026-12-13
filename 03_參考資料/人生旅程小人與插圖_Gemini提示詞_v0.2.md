# 人生旅程小人與插圖｜Gemini 生圖提示詞 v0.2

> 建立日期：2026-12-10　｜　v0.2：2026-12-12　｜　用途：人生旅程模式（計畫書 v0.4 第 8 節）的角色與站點插圖
> **v0.2 新增**：第 5 節「背面走路循環 4 張」、第 6 節「路邊虛構角色」（3D 捲動原型 `web/prototypes/journey-3d.html` 用）。第 0–4 節與 v0.1 相同；v0.1 在 `舊版/`。
> 基底：`C:\Users\USER\Desktop\TAICA\統一風格的圖像\assets\illustrations\` 的小麥肯錫人（`little-mckinsey-reference.jpg`）與既有圖示素材表（`Gemini_Generated_Image_3igckr3igckr3igc.jpg`）
> 風格規範沿用該專案 Skill `mckinsey-teaching-card` 第 5、7 節，本檔只補「這次作業需要的角色與動作」。

---

## 0. 使用方式

1. **每一次生圖都要附參考圖**，只寫文字的話角色會走樣：
   - 角色類（第 1、2 節）：附 `little-mckinsey-reference.jpg`；女性、中性角色定稿後，改附該角色自己的三視圖。
   - 物件類（第 3 節）：附 `little-mckinsey-reference.jpg` 和 `Gemini_Generated_Image_3igckr3igckr3igc.jpg`。
2. **依順序生成**：先做第 1 節的三視圖，三個角色定稿後才做第 2 節的姿勢。順序反過來，每張的臉和衣服容易不一致。
3. **白底、不要文字**：每段提示詞都要求純白底，方便用既有的 `scripts/crop_icon_sheet.py` 裁切去背（它只移除和外框相連的白色，白襯衫會保留）。
4. 一次生不好就重生同一段，不要在同一個對話裡一直疊修改，風格會漂移。滿意的那張存下來，再開下一段。
5. **檔名建議**（放進你要開的 asset 資料夾）：
   - 三視圖：`char-<m|f|n>-turnaround.png`
   - 姿勢：`char-<m|f|n>-<動作>.png`，例如 `char-f-wedding.png`
   - 物件：`prop-<名稱>.png`，例如 `prop-house-key.png`
   - Gemini 原始素材表也保留，例如 `sheet-f-poses-a.jpg`

**分批計畫**（每批確認後再做下一批）

| 批次 | 內容 | 張數 | 依賴 | 用在哪裡 |
|---|---|---|---|---|
| 第 1 批 | 三個角色的三視圖（第 1 節） | 3 | 無 | 定稿角色外觀 |
| 第 1 批（可同時） | 物件素材表 P1 站點、P2 事件與操作、P3 資產類別與目標（第 3 節） | 3 | 無，只需既有參考圖 | 道路站點、隨機事件、結算按鈕、表單與配置表 |
| 第 2 批 | 男性姿勢 2-A、2-B 各一張（試做） | 2 | 第 1 批男性三視圖 | 確認動作數量與清晰度夠不夠 |
| 第 3 批 | 女性、中性姿勢 2-A、2-B | 4 | 第 1 批定稿＋第 2 批試做通過 | 依性別換造型 |

合計 15 張素材表，裁切後約 81 張小人姿勢、27 個物件圖示。第 2 批試做時如果發現九格太小、臉部糊掉，第 3 批改成 2×2（每張 4 格、張數加倍）。

**可直接沿用的既有圖示**（`統一風格的圖像\assets\illustrations\icons\`，不必重生）：`target`（人生目標）、`scale`（資產負債）、`compass`（風險問卷）、`magnifier`（wiki 說明連結）、`funnel`（介紹區漏斗）、`stairs`（進度）。

**共用角色描述**（第 1、2 節每段都已經內含，這裡列出來方便對照）

```text
Crisp flat blue corporate vector illustration style, chibi proportions (about 3 heads tall), clean dark-navy outlines (#0F2942) of even weight, flat fills with one simple cel-shade tone, pure white background (#FFFFFF). Color palette limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF, plus natural skin tone and dark hair. NO text, NO letters, NO numbers, NO logos, NO watermarks.
```

---

## 1. 角色定稿：三視圖（共 3 張）

> 遊戲是 3D 道路往畫面深處延伸，小人大多時間是**背對鏡頭往前走**，所以一定要有背面。

### 1-1 男性（沿用原角色，補背面）

```text
Attached is a character reference. Create a character turnaround sheet of THIS EXACT character: same face, same neat dark hair, same thin flat-top rectangular glasses, same white shirt, royal navy blue blazer, dark navy trousers and dark loafers. Do not redesign anything.

Layout: 3 full-body views side by side on a pure white background (#FFFFFF), wide 16:9 canvas, equal size, standing neutral pose with arms relaxed: (1) front view, (2) three-quarter back view, (3) back view walking away from the viewer. Generous white space between views. No ground shadow, no floor line.

Crisp flat blue corporate vector illustration style, chibi proportions (about 3 heads tall), clean dark-navy outlines (#0F2942) of even weight, flat fills with one simple cel-shade tone. Color palette limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF, plus natural skin tone and dark hair. NO text, NO letters, NO numbers, NO logos, NO watermarks.
```

### 1-2 女性（同系列新角色）

```text
Attached is a character reference of a male consultant. Create a NEW female character who clearly belongs to the SAME illustration series: identical drawing style, outline weight, head-to-body ratio, face construction, eye style and coloring method.

Her design: young professional woman in her late 20s, neat dark navy-black hair in a shoulder-length bob tucked behind one ear, the same thin flat-top rectangular glasses as the reference, white blouse, royal navy blue blazer, dark navy straight trousers, dark flat loafers. Friendly, confident expression. Modest, professional, not sexualized.

Layout: 3 full-body views side by side on a pure white background (#FFFFFF), wide 16:9 canvas, equal size, standing neutral pose with arms relaxed: (1) front view, (2) three-quarter back view, (3) back view walking away from the viewer. Generous white space between views. No ground shadow, no floor line.

Crisp flat blue corporate vector illustration style, chibi proportions (about 3 heads tall), clean dark-navy outlines (#0F2942) of even weight, flat fills with one simple cel-shade tone. Color palette limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF, plus natural skin tone and dark hair. NO text, NO letters, NO numbers, NO logos, NO watermarks.
```

### 1-3 中性（給選「不想透露」的玩家，見文末待決 1）

```text
Attached is a character reference of a male consultant. Create a NEW gender-neutral character who clearly belongs to the SAME illustration series: identical drawing style, outline weight, head-to-body ratio, face construction, eye style and coloring method.

Their design: young professional in their late 20s with an androgynous look, soft medium-short dark hair with a side part covering the ears, round thin-frame glasses (instead of rectangular), white shirt, royal navy blue blazer, dark navy straight trousers, dark loafers. Calm, friendly expression. Neither clearly male nor clearly female.

Layout: 3 full-body views side by side on a pure white background (#FFFFFF), wide 16:9 canvas, equal size, standing neutral pose with arms relaxed: (1) front view, (2) three-quarter back view, (3) back view walking away from the viewer. Generous white space between views. No ground shadow, no floor line.

Crisp flat blue corporate vector illustration style, chibi proportions (about 3 heads tall), clean dark-navy outlines (#0F2942) of even weight, flat fills with one simple cel-shade tone. Color palette limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF, plus natural skin tone and dark hair. NO text, NO letters, NO numbers, NO logos, NO watermarks.
```

**定稿檢查**：三個角色並排看，線條粗細、頭身比、眼睛畫法、藍色深淺要一致；女性和中性角色的西裝顏色要和男性相同。

---

## 2. 姿勢素材表（每個角色 2 張，共 6 張）

每張是 3×3 九格。生成時**附上該角色第 1 節定稿的三視圖**，把下面 `{CHARACTER}` 換成對應描述：

| 角色 | `{CHARACTER}` 換成 |
|---|---|
| 男 | `the male consultant (short neat dark hair, thin flat-top rectangular glasses)` |
| 女 | `the female consultant (shoulder-length dark bob, thin flat-top rectangular glasses)` |
| 中性 | `the gender-neutral consultant (medium-short dark hair, round thin-frame glasses)` |

### 2-A 走路與情緒（遊戲中最常出現）

```text
Attached is the character turnaround sheet of {CHARACTER}. Create a 3×3 pose sheet of THIS EXACT character. Same face, hair, glasses, outfit and colors in every cell; do not redesign.

Layout: 9 full-body poses in a clean 3×3 grid on a pure white background (#FFFFFF), square 1:1 canvas. Each figure centered in its cell, same scale (same head size in every cell), feet at the same baseline height within each row. Generous white space; NO grid lines, NO frames, NO ground shadows.

THE 9 POSES (left to right, top to bottom):
1. Back view, walking away from the viewer, left foot forward, arms swinging naturally.
2. Back view, walking away from the viewer, right foot forward, arms swinging naturally.
3. Three-quarter back view, walking forward and glancing over the shoulder with a smile.
4. Front view, idle standing, friendly smile, small wave with one hand.
5. Front view, happy jump with both fists raised, celebrating.
6. Front view, worried expression, one hand on the back of the head, slight sweat drop.
7. Front view, shocked expression, both hands raised in surprise, small lightning zigzag beside the head.
8. Front view, thumbs up with a confident smile.
9. Front view, pointing to the right side with an open hand, presenting something.

Crisp flat blue corporate vector illustration style, chibi proportions (about 3 heads tall), clean dark-navy outlines (#0F2942) of even weight, flat fills with one simple cel-shade tone. Color palette limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF, plus natural skin tone and dark hair. Only one character per cell. NO text, NO letters, NO numbers, NO logos, NO watermarks.
```

### 2-B 人生關卡（每一關一個動作）

```text
Attached is the character turnaround sheet of {CHARACTER}. Create a 3×3 pose sheet of THIS EXACT character. Same face, hair, glasses, outfit and colors in every cell; do not redesign. Props are drawn in the same flat style and the same limited palette.

Layout: 9 full-body poses in a clean 3×3 grid on a pure white background (#FFFFFF), square 1:1 canvas. Each figure centered in its cell, same scale (same head size in every cell). Generous white space; NO grid lines, NO frames, NO ground shadows.

THE 9 POSES (left to right, top to bottom):
1. Starting a journey: carrying a small backpack, stepping forward with an excited smile.
2. Packing: kneeling beside an open briefcase, placing a stack of banknotes and a small gold bar inside.
3. Budgeting: holding a long paper receipt in one hand and a calculator in the other, focused expression.
4. Saving for a rainy day: holding an open umbrella with small rain drops above it, a piggy bank at the feet.
5. Wedding: holding a small open ring box with a ring, joyful smile, small hearts floating nearby.
6. Having a child: pushing a baby stroller (the baby is hidden by the stroller hood), gentle smile.
7. Buying a home: holding up a large house key, standing next to a small simple house.
8. Market storm: holding a tablet showing a falling line chart with a downward arrow, nervous expression.
9. Retirement: the SAME character aged to about 62 years old, hair turned light gray, same glasses and outfit, sitting relaxed in a rocking chair holding a cup of tea, content smile.

Crisp flat blue corporate vector illustration style, chibi proportions (about 3 heads tall), clean dark-navy outlines (#0F2942) of even weight, flat fills with one simple cel-shade tone. Color palette limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF, plus natural skin tone and dark hair. Only one person per cell. NO text, NO letters, NO numbers, NO logos, NO watermarks.
```

**姿勢與關卡對照**（8.1 的關卡編號）

| 素材表格子 | 用在哪裡 |
|---|---|
| 2-A 第 1、2 格 | 走路動畫（兩張交替播放） |
| 2-A 第 3 格 | 剛抵達站點的過場 |
| 2-A 第 4 格 | 卡片 0 出發、待機 |
| 2-A 第 5 格 | 隨機事件 E6 加薪、目標達成 |
| 2-A 第 6 格 | 隨機事件撐不住、自由現金流變負 |
| 2-A 第 7 格 | 隨機事件出現的瞬間 |
| 2-A 第 8、9 格 | 人生結算（第 10 關） |
| 2-B 第 1–8 格 | 卡片 0–7 |
| 2-B 第 9 格 | 卡片 9 退休 |

---

## 3. 物件圖示（3 張 3×3 素材表）

每張都附 `little-mckinsey-reference.jpg` 和既有素材表 `Gemini_Generated_Image_3igckr3igckr3igc.jpg`。三張共用下面這段開頭，只把最後的「THE 9 OBJECTS」換成 P1、P2、P3 各自的清單（沿用 Skill 第 7-1 節的範本）。

**共用開頭**

```text
Attached are two reference images. Image 1 is a character style reference. Image 2 is an existing icon sprite sheet. Create a NEW icon sprite sheet that matches Image 2 EXACTLY in style, so both sheets look like one icon set: same thick dark-navy outline weight, same rounded corners, same flat fills with one simple cel-shade tone, same viewing angle, same icon size and spacing.

Layout: 9 standalone objects in a clean 3×3 grid on a pure white background (#FFFFFF). Square 1:1 canvas. Each object centered in its cell, filling about 70% of the cell, all with equal visual weight. Generous white space; NO grid lines, NO frames, NO background circles.

Color palette strictly limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF. Keep gray to a minimum. No other colors.

These icons will be displayed small (about 80px): bold simple silhouettes, minimal interior detail, instantly recognizable when shrunk.
NO text, NO letters, NO numbers, NO logos, NO watermarks, NO people, NO hands.
```

### P1 道路站點（卡片 0–9 的路標）

```text
THE 9 OBJECTS (left to right, top to bottom):
1. A wooden signpost with one arrow pointing forward (journey start).
2. A closed briefcase with a few banknotes peeking out (assets and debts).
3. A long paper receipt curling beside a calculator (monthly spending).
4. A piggy bank sheltered under a small open umbrella (emergency fund).
5. A small open ring box with a ring inside (wedding).
6. A baby stroller seen from the side (first child).
7. A small house with a big key in front of it (buying a home).
8. A storm cloud with a lightning bolt above a falling line chart (market storm).
9. A rocking chair (retirement).
```

### P2 隨機事件與操作按鈕（8.5、8.6）

```text
THE 9 OBJECTS (left to right, top to bottom):
1. An empty open wallet with a single coin falling out (income interruption).
2. A first-aid medical kit (medical expense).
3. A teacup next to a walking cane (caring for a family member).
4. A toolbox with a wrench lying on top (home repair).
5. A school backpack with a pencil and a book sticking out (child's tutoring fees).
6. A stack of coins with a bold upward arrow (pay raise).
7. A checkered finish-line flag on a pole (life summary / finish).
8. Two curved arrows forming a circle (play again).
9. A small control panel with three vertical sliders (fine-tune settings).
```

### P3 資產類別、目標與其他（配置表、表單、寄結果）

```text
THE 9 OBJECTS (left to right, top to bottom):
1. A rising candlestick chart on a small board (stocks).
2. A rolled certificate tied with a ribbon (bonds).
3. Three stacked gold bars (gold).
4. A cluster of three office buildings with a coin in front (REITs).
5. A neat stack of banknotes with two coins (cash).
6. A donut chart split into four segments (asset allocation).
7. A compact car seen from the side (car purchase goal).
8. A graduation cap on top of a closed book (education / study abroad goal).
9. A sealed envelope with a small paper plane (email the results).
```

**裁切去背**（在 `統一風格的圖像` 專案裡執行，`--out` 改成你的 asset 資料夾）：

```powershell
python scripts/crop_icon_sheet.py <P1素材表.jpg> "signpost,briefcase,receipt,emergency-fund,ring-box,stroller,house-key,market-storm,rocking-chair" --out <你的asset資料夾>
```

```powershell
python scripts/crop_icon_sheet.py <P2素材表.jpg> "income-cut,first-aid,family-care,toolbox,school-bag,pay-raise,finish-flag,replay,sliders" --out <你的asset資料夾>
```

```powershell
python scripts/crop_icon_sheet.py <P3素材表.jpg> "stocks,bonds,gold,reits,cash,allocation,car,graduation,email" --out <你的asset資料夾>
```

**注意**：P3 的資產類別圖示只能用藍色系，在配置表上要靠圖示外形和文字區分，不能取代網頁現有的資產類別顏色（股票、債券、黃金、REITs、現金各有一色）。

姿勢素材表也可以用同一支腳本裁，名稱依格子順序填，例如 `"f-walk-back-1,f-walk-back-2,..."`。

---

## 4. 已決定（2026-12-10，使用者同意建議）

1. **選「不想透露」的玩家**：用第三個中性角色（第 1-3 節）。
2. **配色**：插圖維持小麥肯錫人的藍色系（主色 `#2563EB`、外框 `#0F2942`）；8.7 改寫時把網頁主色（現為青綠色 `--accent #1F6F68`）改成同一套藍色。網頁的股票色已經是藍色（`--c-stock #2F5D8A`），改色時要確認兩者分得開。
3. **退休時小人變老**：2-B 第 9 格頭髮變灰，其餘不變。

> 本檔只寫提示詞，尚未生成任何圖片。角色與物件生成後，8.7、8.8 再依實際素材改寫（PNG 在 3D 場景中以「永遠面向鏡頭的平面」呈現）。

---

## 5. 背面走路循環 4 張（v0.2 新增）

> 原因（2026-12-12）：現有的 `01-back`、`02-back-walk` 兩張只有腳掌位置差一點，縮小到遊戲畫面上看不出兩腳擺動。改成 4 張一組的走路循環，跨步要誇張一點。
> 每個角色各生一張，**附上該角色的三視圖**（`asset/characters/<角色>/turnaround.jpeg`），`{CHARACTER}` 依第 2 節的對照表替換。

```text
Attached is the character turnaround sheet of {CHARACTER}. Create a 4-frame WALK CYCLE of THIS EXACT character seen from DIRECTLY BEHIND, walking straight away from the viewer. Same hair, glasses, outfit and colors in every frame; do not redesign.

Layout: 4 full-body figures in one horizontal row on a pure white background (#FFFFFF), wide 16:9 canvas. Every figure exactly the same size, centered in its quarter, feet on the same baseline. Generous white space; NO grid lines, NO frames, NO ground shadows.

THE 4 FRAMES (left to right):
1. Contact: LEFT leg stepping forward (left foot further up the picture, heel down), right leg behind with the sole of the right shoe clearly visible. Right arm swings forward, left arm swings back. Wide, exaggerated stride.
2. Passing: legs close together, right leg passing the left, body slightly higher. Arms near the sides.
3. Contact: RIGHT leg stepping forward, left leg behind with the sole of the left shoe clearly visible. Left arm swings forward, right arm swings back. Same wide stride as frame 1, mirrored.
4. Passing: legs close together, left leg passing the right, body slightly higher. Arms near the sides.

The leg and arm positions must be clearly different between frames 1 and 3 even when the image is shrunk to 60 pixels tall.

Crisp flat blue corporate vector illustration style, chibi proportions (about 3 heads tall), clean dark-navy outlines (#0F2942) of even weight, flat fills with one simple cel-shade tone. Color palette limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF, plus natural skin tone and dark hair. Only one character per frame. NO text, NO letters, NO numbers, NO logos, NO watermarks.
```

**檔名**：`asset/characters/<角色>/walk-back.png`；裁切後 `walk-back-1` 到 `walk-back-4`，網頁用的 WebP 放 `web/img/characters/<角色>/`。

---

## 6. 路邊虛構角色（v0.2 新增）

> 決定（2026-12-12）：路邊揮手的角色**不用真人**（肖像權、被誤認為背書、政治立場），改用虛構角色代表「財經名嘴」「財經記者」「某國總統」三種特質。造型是「大頭＋William 的身體」。
> 每個角色生一張 1×2（揮手、拿道具），**附 William 的三視圖**（`asset/characters/william/turnaround.jpeg`）當身體與畫風參考。
> 生成後請自己確認：**長相不能像任何真實人物**；看起來像某位名人就重生。

**共用段落**（三段提示詞最後都接這一段）

```text
The character must be an original, generic person who does NOT resemble any real, living or historical person, celebrity, journalist or politician. No real-world flags, emblems, party colors or national symbols.

Layout: 2 full-body poses side by side on a pure white background (#FFFFFF), wide 16:9 canvas, same scale, feet on the same baseline: (1) front view, friendly wave with one hand raised; (2) front view, holding the prop described above toward the viewer. Generous white space; NO grid lines, NO frames, NO ground shadows.

Crisp flat blue corporate vector illustration style, clean dark-navy outlines (#0F2942) of even weight, flat fills with one simple cel-shade tone. Color palette limited to: outline #0F2942, navy #1D4E89, royal blue #2563EB, sky blue #60A5FA, ice blue #DBEAFE, white #FFFFFF, plus natural skin tone and hair color, and at most ONE extra accent color named above. NO text, NO letters, NO numbers, NO logos, NO watermarks.
```

### 6-1 財經名嘴

```text
Attached is the character turnaround sheet of the male consultant. Create a NEW comic side character in the SAME illustration series. Keep the attached character's BODY, outfit style and drawing style, but give him an oversized BIG HEAD (head about 1.6 times the normal size, bobblehead look) with his own original face: a fictional TV finance commentator in his 50s, slicked-back dark hair, very expressive excited face, no glasses. Outfit: the same navy blazer with a bright accent pocket square. Prop: a handheld microphone; in pose 2 he holds the microphone and points to a small floating line chart with an upward arrow. Accent color: warm orange #F2A65A (pocket square only).
```

### 6-2 財經記者

```text
Attached is the character turnaround sheet of the male consultant. Create a NEW comic side character in the SAME illustration series. Keep the attached character's BODY and drawing style, but give the character an oversized BIG HEAD (head about 1.6 times the normal size, bobblehead look) with an original face: a fictional finance reporter in their 30s, short tidy hair, round glasses, curious calm expression. Outfit: navy blazer over a light sweater, a blank press badge on a lanyard. Prop: a rolled-up newspaper with only abstract lines and a tiny bar chart on it (no readable words); in pose 2 the character holds the newspaper and a small notepad. Accent color: teal #2E9C8E (lanyard only).
```

### 6-3 某國總統

```text
Attached is the character turnaround sheet of the male consultant. Create a NEW comic side character in the SAME illustration series. Keep the attached character's BODY and drawing style, but give him an oversized BIG HEAD (head about 1.6 times the normal size, bobblehead look) with an original face: a fictional head of state of an unnamed country, in his 60s, neatly combed silver-gray hair, serious confident expression. Outfit: dark navy suit, plain white shirt, plain sky-blue tie. Prop: a hand-held placard showing a shipping container with a big upward arrow (symbolizing tariffs, no words or numbers); in pose 2 he holds the placard up high. Accent color: none.
```

**檔名**：`asset/npc/{pundit,reporter,president}.png`；裁切後 `-wave`、`-prop` 各一張。原型裡目前用 William 揮手圖加名牌佔位，換圖只要改 `journey-3d.js` 的 `NPCS` 與圖片路徑。
