# 路人 NPC 插圖｜Hugging Face 提示詞 v0.1

- 日期：2026-12-13
- 工具：Hugging Face MCP `Z-Image-Turbo`（1024×1024，預設 8 steps），Claude 代為產生
- 原圖：`asset/characters/npc/{grandpa,auntie,courier,fortune,banker,granny}.webp`（`bro.webp` 也保留，但 8+9 在遊戲裡改用 3D 模型）
- 網頁用圖：瀏覽器 canvas 去背（邊緣白色 flood fill）、裁切、高 512px → `web/img/characters/npc/*.webp`
- 全部是虛構路人，不對應真實人物，不放品牌、標誌、文字

## 共用開頭

> Cute chibi cartoon character illustration, full body, big head small body proportions, clean thick dark outlines, flat cel shading, soft colors, pure white background, no text, no logo.

## 各角色（接在共用開頭後）

| 檔名 | 角色 | 描述 | seed |
|---|---|---|---|
| grandpa | 看報紙的阿公 | A kind elderly Taiwanese grandpa with bald head and grey side hair, round glasses, white undershirt and grey trousers, sitting on a small wooden park bench reading a newspaper, newspaper lowered so his face is visible | 985610 |
| bro | 8+9 | A cheeky young Taiwanese guy wearing a white tank top, black baseball cap turned backwards, dark sunglasses, thin gold chain, blue shorts and blue-white flip-flops, sitting on a purple customized scooter with cyan neon underglow, giving a thumbs up with a grin | 213414 |
| auntie | 菜籃族阿姨 | A cheerful middle-aged Taiwanese auntie with short curly permed dark hair, pink floral blouse, dark purple trousers, carrying a woven bamboo shopping basket with green onions and vegetables on her arm | 930225 |
| courier | 外送小哥 | A young food delivery rider wearing an orange open-face helmet, navy jacket, dark pants, carrying a big plain orange insulated delivery box backpack, looking at a smartphone（加 no brand） | 482104 |
| fortune | 算命仙 | A friendly old fortune teller with long white beard, small round glasses, black skullcap, dark blue traditional long robe, sitting behind a small table covered with red cloth, holding a folding fan, a blank vertical banner on a pole | 316510 |
| banker | 理專 | A smiling young bank financial advisor with neatly slicked black hair, navy suit, white shirt and red tie, holding a blue document folder, slight polite bow | 150737 |
| granny | 跳舞的阿嬤 | A joyful energetic Taiwanese grandma with short curly grey permed hair, red blouse, dark trousers and white sneakers, doing a happy park dance with a yellow folding fan | 651079 |
