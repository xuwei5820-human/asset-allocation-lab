/* 人生旅程 3D 全螢幕疊層（2026-12-13，由 web/prototypes/journey-3d.js 整合進正式頁）
   - 疊層本身（#j3d，position:fixed、overflow-y:auto）就是捲動容器：捲動位置決定小人在 3D 道路上的位置。
   - 第 1 段較短；之後每段約 2.5 個螢幕走路（歲月流逝）＋0.6 個螢幕停站出題。
   - 還沒回答的站後面不延伸捲軸（不是硬擋捲動），答完才能繼續往前走；也可以按「先用範例」。
   - 資料全部走 window.AAL_GAME（app.js 提供）：答案直接寫進正式頁的資料，旅程只負責呈現與操作。
   - 3D 場景只在第一次開啟時才建立（Three.js 動態載入）；關閉時暫停繪製，頁面照常使用。
   - 背景（交通、捷運、陶朱隱園、戰機坦克、看板、路邊角色）都是程式畫的低多邊形，不用照片或外部模型。
   - 減少動態：小人直接跳站、背景不動，天色照樣隨站切換；沒有 WebGL：只留題目面板，照樣可以玩完。 */

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
// 疊層內所有 id 都加 g3 前綴：$("hud") → #g3Hud，避免和正式頁撞名
const $ = (id) => document.getElementById("g3" + id.charAt(0).toUpperCase() + id.slice(1));
const fmt = (n) => (n < 0 ? "−" : "") + "NT$" + Math.abs(Math.round(n)).toLocaleString("zh-TW");
const fmtW = (n) => (n < 0 ? "−" : "") + (Math.round(Math.abs(n) / 1000) / 10).toLocaleString("zh-TW") + " 萬";
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const walkEase = (x) => .7 * x + .3 * x * x * (3 - 2 * x);   // 長距離走路：中段等速，頭尾稍緩

/* ---------- 靜態資料（配置組合、統計值、範例值都由 AAL_GAME 提供，這裡只留顯示用的顏色） ---------- */
const ASSETS = [["stock", "股票", "#6E9CD0"], ["bond", "債券", "#7DBA88"], ["gold", "黃金", "#E0BC4E"], ["reit", "REITs", "#D98B68"], ["cash", "現金", "#A0B3B6"]];
const CHAR = { m: "william", f: "vivian", x: "alex" };

// 每站一個主問題（每月開銷站例外：兩條滑桿一次確認）；「先用範例」的值一律取 AAL_GAME 的 defaults
const STOPS = [
  { t: "出發", icon: "01-signpost", q: { type: "ranges", fields: [{ key: "income", label: "每月稅後薪資", min: 25000, max: 150000, step: 1000, money: true }] } },
  { t: "整理行囊", icon: "02-briefcase-cash", q: { type: "ranges", fields: [{ key: "cash", label: "現在有多少現金與存款？", min: 0, max: 3000000, step: 10000, money: true }] } },
  { t: "每月開銷", icon: "03-calculator-receipt", q: { type: "ranges", fields: [
    { key: "essential", label: "必要開銷（伙食、固定成本如房租水電交通保險、醫藥）", min: 5000, max: 100000, step: 500, money: true },
    { key: "flexible", label: "彈性開銷（娛樂、購物）", min: 0, max: 60000, step: 500, money: true }] } },
  { t: "雨天基金", icon: "04-piggy-umbrella", q: { type: "choice", key: "efMonths", label: "萬一收入中斷，預備金要撐幾個月？", opts: [[3, "3 個月"], [6, "6 個月"], [9, "9 個月"], [12, "12 個月"]] } },
  { t: "結婚", icon: "05-ring", art: "05-marriage", q: { type: "choice", key: "marry", label: "你打算結婚嗎？", opts: [["yes", "打算結婚"], ["no", "不打算"], ["done", "已經結婚"]] } },
  { t: "第一個孩子", icon: "06-stroller", art: "06-baby", q: { type: "choice", key: "child", label: "你打算生孩子嗎？", opts: [["yes", "打算生"], ["no", "不打算"], ["done", "已經有孩子"]] } },
  { t: "買房或租屋", icon: "07-house-key", art: "07-home", q: { type: "choice", key: "house", label: "你打算買房還是租屋？", opts: [["buy", "買房"], ["rent", "租屋"], ["own", "已經有房"]] } },
  { t: "市場風暴", icon: "08-storm-crash", art: "08-market-drop", q: { type: "choice", key: "w1", label: "定期定額的部位一年內跌了 20%，你會？", opts: [[0, "全部賣掉"], [1, "賣掉一部分"], [2, "停扣觀望"], [3, "照常扣款"], [4, "加碼扣款"]] } },
  { t: "退休", icon: "09-rocking-chair", art: "09-retirement", q: { type: "ranges", fields: [{ key: "retireAge", label: "預計幾歲退休？", min: 45, max: 70, step: 1, unit: " 歲" }] } },
  { t: "人生結算", icon: "10-finish-flag", art: "08-thumbs-up", q: null }
];
const N = STOPS.length;
// 站與站之間的小知識看板：定案文字見 01_計畫書/人生旅程小知識看板文字_草稿_v0.1.md（2026-12-13 定案）。
// 看板放標題＋短句；經過時字幕放完整說明。數字出處（知識庫案例、主計總處、央行）與試算過程都在該檔。
const BOARDS = [
  { t: "複利", s: "時間越長，利息會再生利息。", c: "每月存平均經常性薪資的一成（約 4,788 元），假設年報酬 5%，30 年後約 390 萬元，本金只有 172 萬元。", code: "TVM-001" },
  { t: "儲蓄率", s: "收入扣掉開銷和貸款本息，才是能存的錢。", c: "台灣家庭平均一年可支配所得 121 萬、消費 92 萬，存下 29 萬，儲蓄率約 24%；換成每月約存 2.4 萬。", code: "FIN-002" },
  { t: "預備金要分開放", s: "同一筆存款，不能同時當預備金又當頭期款。", c: "信用卡額度不等於現金。例：必要支出 3 萬 × 6 個月＋備用 2 萬＝需要 20 萬；手上 12 萬，還差 8 萬。", code: "FIN-004" },
  { t: "通膨讓錢變薄", s: "同樣 100 萬，20 年後買得到的東西變少了。", c: "近五年物價平均每年漲 2.25%，今天的 100 萬，20 年後只剩約 64 萬的購買力。帳面賺 5%，實質約 2.69%。", code: "TVM-003" },
  { t: "未來的價格", s: "今天的目標金額，5 年後可能要更多。", c: "網頁範例房價 1,200 萬的兩成頭期款是 240 萬；物價每年漲 2.25%，5 年後約要 268 萬。學費、房價不一定和物價漲一樣快。", code: "GOAL-001" },
  { t: "本息平均攤還", s: "每月付一樣多，越前期付的利息越多。", c: "房貸 960 萬、利率 2.31%、30 年，每月約付 3.7 萬；第一期有 1.85 萬是利息，第 10 年剩約 1.37 萬。", code: "FIN-003" },
  { t: "跌得多，回得慢", s: "跌 50% 之後，要漲 100% 才回到原點。", c: "100 萬跌到 70 萬是 −30%，要再漲約 42.86% 才回本。過去最大跌幅不是未來損失的上限。", code: "SCEN-002" },
  { t: "分散風險", s: "漲跌不同步的資產放在一起，整體波動會變小。", c: "股債 60／40、波動假設 20% 與 6%、相關係數 0.2，組合波動約 12.7%，低於兩者加權的 14.4%。波動不等於最大損失。", code: "PORT-002" },
  { t: "退休缺口", s: "退休後的生活費，扣掉年金收入，才是要自己準備的。", c: "每年生活費 60 萬、年金 24 萬，每年缺 36 萬；撐 30 年、實質報酬假設 2%，退休時約需 806 萬。這不是「安全退休金額」。", code: "GOAL-003" }
];
// 路邊揮手的角色：真人 Q 版大頭小人（D-2026-12-13-07；圖由使用者以 Gemini 產生，提示詞見 03_參考資料/路邊真人角色Q版_Gemini提示詞_v0.1.md）
// 靠近按 K 對話（2026-12-13 使用者指定台詞，畫面不標出處；出處依使用者說明：謝孟恭《灰階思考》、游庭澔本人 YouTube 頻道、Trump 競選口號）
const NPCS = [
  { name: "謝孟恭", img: "xie-menggong", pos: .72, lines: ["爆掉的往往不是韭菜，而是那個報酬破 1000% 的天才；槓桿開太大，績效再神照樣被抬出場。"] },
  { name: "游庭澔", img: "you-tinghao", voice: "audio/you-tinghao.mp3", pos: 5.72, lines: ["AI 泡沫總不可能被一根老二戳破吧。"] },
  { name: "Trump", img: "trump", voice: "audio/trump.mp3", pos: 6.72, lines: ["Make America Great Again"] },
  // 實況主（2026-12-14 使用者要求；圖由使用者以 Gemini 產生，提示詞見 03_參考資料/實況主角色Q版_Gemini提示詞_v0.1.md）
  // 台詞用粉絲常留的梗（Claude 依 PTT 留言與新聞擬、使用者確認；超負荷第 1 句、國動第 1 句為使用者指定），不是本人原話
  { name: "統神", img: "tongshen", voice: "audio/tongshen.mp3", pos: 6.25, lines: ["大盤一跌就認賠殺出？是你？", "聊天室刷 777 靠運氣，帳戶要到 7 位數，靠的是每個月定期定額。"] },
  { name: "國動", img: "guodong", voice: "audio/guodong.mp3", pos: 3.75, lines: ["可愛是裝的，但對弟弟的思念卻裝不出來。", "帳面虧損很大程度是一種感覺，越在意越想亂賣。先轉念，再回頭看你的配置。"] },
  { name: "超負荷", img: "chaofuhe", voice: "audio/chaofuhe.mp3", pos: 1.75, lines: ["颱背↗️ 泰北↘️ 太伯↗️ 我的家，台北順起來，台北順起來，美感就會自然來。", "我跟 Faker 單挑雷茲 9：1，但跟市場對做，是市場 9 我 1。"] },
  { name: "羅傑", img: "roger", voice: "audio/roger.mp3", pos: 7.85, lines: ["借錢 all in 還說穩賺？你是 2486 喔？", "異變魔術師把分數變不見，槓桿把你的本金變不見。"] },
  // 虛構路人（2026-12-13 使用者：NPC 再多一點，台詞由 Claude 寫）：插圖以 Hugging Face Z-Image-Turbo 產生，按 K 依序說下一句
  { name: "看報紙的阿公", img: "grandpa", h: 2.2, blob: 1.1, move: "idle", pos: 1.3, lines: ["少年仔，報紙頭條天天喊崩盤，我看了五十年，日子還是照樣過。", "我年輕時聽人報明牌，存的錢都繳了學費。雞蛋分幾個籃子放，晚上比較好睡。"] },
  { name: "8+9", model: "bro", pos: 2.25, lines: ["兄弟！借錢開槓桿？母湯喔，翻車比我騎車還快啦！", "我阿母說：賺快錢的都上新聞，慢慢存的都在家吃飯。"] },
  { name: "菜籃族阿姨", img: "auntie", move: "wave", pos: 3.25, lines: ["隔壁說她那支股票賺翻了！……她賠掉的那三支都沒講啦。", "買菜一把蔥都會比價，買基金怎麼不先看手續費？"] },
  { name: "外送小哥", img: "courier", move: "idle", pos: 4.3, lines: ["車子壞掉那個月我才懂：預備金先存好，收入停了才不會慌。", "一天跑幾十單，收入不固定，所以我每個月先存再花。"] },
  { name: "算命仙", img: "fortune", h: 2.3, blob: 1.2, move: "idle", pos: 5.25, lines: ["我算得出你的桃花，算不出明天的股價——沒有人算得出來啦。", "想轉運？定期定額、長期持有、少看盤，比安太歲有效。"] },
  { name: "理專", img: "banker", move: "bow", pos: 7.4, lines: ["市場剛跌完，正是……咳，先別急著簽，問清楚費用一年多少。", "簽約前問三件事：費用多少、最壞賠多少、多久才能拿回錢。高配息也可能是從本金配出來的。"] },
  { name: "跳舞的阿嬤", img: "granny", move: "dance", pos: 8.35, lines: ["退休不是錢越多越好，是要夠用到最後一天。", "錢要顧，膝蓋也要顧！醫療費是退休後很大的一筆開銷喔。"] }
];

function main() {
const AAL = window.AAL_GAME;
const root = document.getElementById("j3d");
if (!root) { console.warn("[journey-3d] 找不到 #j3d，沿用原本的旅程。"); return; }

/* ---------- 狀態：全部來自 AAL_GAME 的快照 G；每次寫入後用回傳值更新 ---------- */
let G = AAL.get();
let isOpen = false, opener = null, savedTop = 0, sceneStarted = false, scene = null;
const keysOf = (q) => q ? (q.type === "ranges" ? q.fields.map((f) => f.key) : [q.key]) : [];
const isAns = (k) => G.answered.indexOf(k) >= 0;
const defOf = (k) => { const d = G.defaults ? G.defaults[k] : null; return d != null ? d : (k === "retireAge" ? G.life.retire : d); };
const val = (k) => { const v = G[k]; return v != null ? v : defOf(k); };
const charName = () => CHAR[G.gender] || "alex";
const calc = () => G.calc;
const stateKey = () => JSON.stringify([G.answered, G.gender, G.age, G.income, G.cash, G.essential, G.flexible, G.efMonths, G.marry, G.child, G.house, G.w1, G.retireAge]);

// 旅程小遊戲（2026-12-13 使用者要求）：跳起來吃金幣，另計「旅程得分」，不影響任何試算數字
const GAME = { score: 0, coin: 0, grow: 0, dodge: 0, hit: 0 };
const COIN_PTS = 10, TRAP_PTS = -20;
const growPts = (age) => Math.round(COIN_PTS * Math.pow(1.05, Math.max(0, val("retireAge") - age)));   // 成長幣：離退休越久越大（示意複利 5%）
/* ---------- 聲音（2026-12-15 使用者要求） ----------
   真人角色：第一次按 K 打開對話時播本人原音（NPCS 的 voice 欄位；一個角色一個檔，和第幾句無關，換句或走開都繼續播完）。
   不疊音：換別的角色說話就停掉前一段；同一個角色還在播時再打開對話不重播。
   背景音樂 audio/bgm.mp3（Kevin MacLeod〈Bit Shift〉，CC BY 3.0，標示放在旅程起始卡）：打開旅程就播；
   對話框打開時暫停（使用者要求），對話框關閉、語音也播完後從暫停處接著播。
   金幣（成長幣同）與踩到陷阱用 Web Audio 合成，不用遊戲原版音效（版權）。
   右上角喇叭按鈕或 M 鍵靜音，記在 localStorage。 */
const SND = (() => {
  const KEY = "aal-sound-off", VOL_BGM = .32;
  let muted = false; try { muted = localStorage.getItem(KEY) === "1"; } catch (e) { /* 無痕模式等 */ }
  let ctx = null, voice = null, voiceWho = -1, bgmOK = true, want = false, talking = false;
  const cache = {};
  const bgm = new Audio(); bgm.loop = true; bgm.preload = "none"; bgm.volume = VOL_BGM;
  bgm.addEventListener("error", () => { bgmOK = false; });
  const playing = () => voice && !voice.paused && !voice.ended;
  function refresh() {   // 背景音樂只在：旅程開著、沒靜音、沒在對話、沒有語音在播、分頁在前景 時播放
    const on = want && !muted && bgmOK && !talking && !playing() && document.visibilityState === "visible";
    if (!on) { if (!bgm.paused) bgm.pause(); return; }
    if (!bgm.src) bgm.src = "audio/bgm.mp3";
    if (bgm.paused) bgm.play().catch(() => {});
  }
  function unlock() {   // 瀏覽器要在使用者操作後才允許出聲：第一次按鍵／點擊時建立 AudioContext
    if (!ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; ctx = new AC(); }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
  }
  function tone(type, f0, f1, t0, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + t0;
    o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + .02);
  }
  function fx(kind) {
    if (muted || !ctx || ctx.state !== "running") return;
    if (kind === "coin") { tone("triangle", 988, 988, 0, .09, .22); tone("triangle", 1319, 1319, .07, .32, .22); }   // 叮—：兩個上升的音
    else { tone("triangle", 180, 60, 0, .28, .4); tone("square", 90, 45, 0, .18, .08); }   // 咚：低沉下滑
  }
  function stopVoice() { if (voice) { voice.pause(); voice.currentTime = 0; } voice = null; voiceWho = -1; refresh(); }
  function say(i, src) {
    if (muted || !src) return;
    if (voiceWho === i && playing()) return;   // 同一個角色還在播：繼續播，不重來
    if (voice) { voice.pause(); voice.currentTime = 0; }
    const a = cache[src] || (cache[src] = new Audio(src)); a.currentTime = 0;
    voice = a; voiceWho = i;
    const done = () => { if (voice === a) { voice = null; voiceWho = -1; refresh(); } };
    a.onended = done;
    a.play().catch(done);
    refresh();
  }
  function talk(on) { talking = on; refresh(); }   // 對話框開／關
  function music(on) { want = on; refresh(); }     // 旅程開／關
  const btn = $("mute");
  function sync() { if (!btn) return; btn.setAttribute("aria-pressed", String(muted)); btn.setAttribute("aria-label", muted ? "開啟聲音" : "關閉聲音"); btn.title = (muted ? "開啟聲音" : "關閉聲音") + "（M）"; btn.classList.toggle("off", muted); }
  function toggle() {
    muted = !muted; try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch (e) { /* 忽略 */ }
    if (muted) stopVoice(); else { unlock(); refresh(); }
    sync();
  }
  if (btn) btn.addEventListener("click", toggle);
  addEventListener("pointerdown", unlock, true); addEventListener("keydown", unlock, true);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") stopVoice(); else refresh(); });
  sync();
  return { fx, say, stopVoice, music, talk, toggle };
})();
function updateScore() { $("hudScore").textContent = GAME.score; $("hudScore").classList.toggle("neg", GAME.score < 0); }
function resetGame() { Object.keys(GAME).forEach((k) => { GAME[k] = 0; }); updateScore(); scene && scene.resetItems(); }
const answered = (i) => keysOf(STOPS[i].q).every(isAns);
const gateIdx = () => { for (let i = 0; i < N; i++) if (!answered(i)) return i; return N - 1; };
function ages() {   // 各站年齡：不倒退、不超過退休年齡；已寫入正式資料的事件年齡（G.ages）優先，沒有時才用統計平均估
  const a = G.age, E = G.ages || {}, m = E.marry || Math.max(a + 1, G.life.marry), r = Math.max(a + 1, E.retire || val("retireAge"));
  const raw = [a, a, a, a, val("marry") === "done" ? a : m, val("child") === "done" ? a : E.child || Math.max(m + 2, G.life.child), E.house || a + 5, a + 10, r, r];
  for (let i = 0; i < N; i++) { raw[i] = Math.min(raw[i], r); if (i) raw[i] = Math.max(raw[i], raw[i - 1]); }
  return raw;
}
const ageAt = (i) => ages()[clamp(i, 0, N - 1)];
function ageAtPos(pos) { if (pos <= 0) return ageAt(0); const i = Math.floor(pos), A = ages(); if (i >= N - 1) return A[N - 1]; return Math.floor(A[i] + (A[i + 1] - A[i]) * (pos - i)); }
// 累積存款（示意）：現金＋每月可存 × 經過月數，不計報酬、也不扣人生目標支出
const wealthAt = (age) => G.cash + G.calc.fcf * 12 * Math.max(0, age - G.age);

/* ---------- 捲軸與題目面板（不需要 WebGL）；捲動容器是 #j3d 本身 ---------- */
// 第 1 段加長：前段被起始說明卡蓋住，說明卡捲走後還要留一段路放練習金幣
const SEG_VH = STOPS.map((_, i) => i === 0 ? 2.8 : 3.1), DWELL_VH = .6;
const segBox = $("segs");
for (let i = 0; i < N; i++) { const d = document.createElement("div"); d.className = "seg"; segBox.appendChild(d); }
const segEls = [...segBox.children], segOff = [], segLen = [];
function layout() {
  const vh = innerHeight, g = gateIdx(); let o = 0;
  segEls.forEach((el, i) => { const L = SEG_VH[i] * vh; el.style.height = L + "px"; el.style.display = i <= g ? "" : "none"; segOff[i] = o; segLen[i] = L; o += L; });
}

let target = -1, at = -1, shownAt = -2, shownKey = "";
// 玩家在某站明確按下答案（選項、就這樣、先用範例）後，收起該站題目視窗、繼續遊戲（2026-12-14 使用者要求）；離開該站後再回來會重新顯示，可以改答案
let panelDone = -1;
function readScroll() {
  const y = Math.max(0, root.scrollTop), g = gateIdx();
  let i = 0; while (i < N - 1 && y >= segOff[i] + segLen[i]) i++;
  const L = segLen[i], f = Math.min(1, (y - segOff[i]) / L), tr = 1 - DWELL_VH * innerHeight / L;
  let pos = i - 1 + walkEase(Math.min(1, f / tr));
  if (reduce) pos = f < tr ? i - 1 : i;           // 減少動態：不做中間的走路位置
  pos = Math.min(pos, g);
  target = pos;
  at = (f >= tr || pos >= g - 1e-6) && pos >= 0 ? Math.min(i, g) : -1;
  updateUI();
}
const stopTop = (i) => Math.round(segOff[i] + segLen[i] - DWELL_VH * innerHeight * .5);   // 停在第 i 站時的捲動位置
function goStop(i) { layout(); root.scrollTo({ top: stopTop(i), behavior: reduce ? "auto" : "smooth" }); }

/* ---------- 路邊角色對話：走到角色旁邊時提示，電腦按 K、手機點按鈕打開對話框 ---------- */
const TALK_R = .16;   // 離角色多近（道路位置，1＝一段路）可以對話
const talkHint = document.createElement("div"), talkBox = document.createElement("div");
talkHint.className = "g3-talkhint"; talkHint.setAttribute("aria-live", "polite");
talkBox.className = "g3-talk"; talkBox.setAttribute("role", "dialog"); talkBox.setAttribute("aria-label", "角色對話"); talkBox.hidden = true;
root.append(talkHint, talkBox);
let talkNear = -1, talkOpen = -1, talkLine = 0;
function updateTalk() {
  // 角色在前方一小段（還在畫面中間）時就能說話，走過去一點點後結束
  // 另外要已經離開角色前一站（target 大於該站），避免快抵達站牌的一瞬間閃出提示
  const near = at < 0 ? NPCS.findIndex((n) => n.pos - target < TALK_R * 1.6 && target - n.pos < TALK_R * .4 && target > Math.floor(n.pos) + .02) : -1;
  if (near === talkNear) return;
  talkNear = near;
  if (near >= 0) talkHint.innerHTML = '<span class="kb-only">按 <kbd>K</kbd> 和' + NPCS[near].name + '說話</span><button type="button" class="btn touch-only" data-talk>和' + NPCS[near].name + "說話</button>";
  talkHint.classList.toggle("on", near >= 0);
  if (talkOpen >= 0 && near !== talkOpen) closeTalk();
}
function openTalk(i, k = 0) {
  talkOpen = i; talkLine = k; talkHint.classList.add("talking"); SND.talk(true);   // 說話時收起電腦版提示，避免和泡泡重疊（手機版留著當「下一句」按鈕）
  const tb = talkHint.querySelector("[data-talk]"); if (tb) tb.textContent = k < NPCS[i].lines.length - 1 ? "下一句" : "結束對話";
  const n = NPCS[i], more = k < n.lines.length - 1;
  if (scene) { scene.say(i, k, more); return; }   // 有 3D：泡泡出現在角色頭上；沒有 WebGL 才用下面的文字框
  talkBox.innerHTML = '<b class="who">' + n.name + '</b><p class="line">' + n.lines[k] + '</p><button type="button" class="btn" data-talk-close>關閉</button>';
  talkBox.hidden = false;
}
function closeTalk() { talkOpen = -1; talkBox.hidden = true; SND.talk(false); talkHint.classList.remove("talking"); const tb = talkHint.querySelector("[data-talk]"); if (tb && talkNear >= 0) tb.textContent = "和" + NPCS[talkNear].name + "說話"; if (scene) scene.say(-1); }
function talkNext() { if (talkOpen < 0) { openTalk(talkNear); SND.say(talkNear, NPCS[talkNear].voice); } else if (talkLine < NPCS[talkOpen].lines.length - 1) openTalk(talkOpen, talkLine + 1); else closeTalk(); }
talkHint.addEventListener("click", (e) => { if (e.target.closest("[data-talk]") && talkNear >= 0) talkNext(); });
talkBox.addEventListener("click", (e) => { if (e.target.closest("[data-talk-close]")) closeTalk(); });

function updateUI() {
  if (panelDone >= 0 && at !== panelDone) panelDone = -1;
  const c = calc(), hud = $("hud"), s = Math.max(0, Math.min(N - 1, at >= 0 ? at : Math.ceil(target)));
  const age = at >= 0 ? ageAt(at) : ageAtPos(target);
  hud.classList.toggle("hide", root.scrollTop < innerHeight * .25);
  $("hudStop").innerHTML = (at >= 0 ? STOPS[s].t : "往「" + STOPS[s].t + "」") + "<small>" + (s + 1) + "／" + N + "</small>";
  $("hudFcf").textContent = fmt(c.fcf); $("hudFcf").classList.toggle("neg", c.fcf < 0);
  $("hudAge").textContent = age + " 歲";
  const w = wealthAt(age); $("hudWealth").textContent = fmtW(w); $("hudWealth").classList.toggle("neg", w < 0);
  $("hudBar").style.width = (clamp((target + 1) / N, 0, 1) * 100) + "%";
  const key = stateKey() + (at === N - 1 ? "/" + GAME.score + GAME.dodge + GAME.hit : "");
  if (at !== shownAt || key !== shownKey) { renderPanel(at); shownAt = at; shownKey = key; }
  $("cont").style.opacity = at >= 0 && at < N - 1 && answered(at) ? "1" : "0";
  // 經過小知識看板時，畫面下方顯示看板主題（3D 字太小時也看得到）
  const b = Math.round(target - .5), tip = $("tip");
  if (at < 0 && b >= 0 && b < BOARDS.length && Math.abs(target - (b + .5)) < .28) { const B = BOARDS[b]; tip.innerHTML = "<b>小知識｜" + B.t + "</b>　" + B.c + '<span class="src">（知識庫 ' + B.code + "）</span>"; tip.classList.add("on"); }
  else tip.classList.remove("on");
  updateTalk();
}

function optBtn(k, v, label) { return '<button type="button" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + (isAns(k) && val(k) === v) + '">' + label + "</button>"; }
function resultHTML(i) {
  const c = calc(), J = val;
  switch (i) {
    case 0: return "扣掉開銷與貸款本息，每月可存 <b>" + fmt(c.fcf) + "</b>。";
    case 1: { const spend = J("essential") + J("flexible"); return "相當於 <b>" + (spend > 0 ? (J("cash") / spend).toFixed(1) : "—") + "</b> 個月的開銷。"; }
    case 2: { const inc = J("income"), sr = inc > 0 ? c.fcf / inc : 0; return "每月可存 <b>" + fmt(c.fcf) + "</b>，儲蓄率 <b>" + Math.round(sr * 100) + "%</b>。" + (c.fcf < 0 ? "入不敷出，後面的目標會很吃力。" : ""); }
    case 3: return "必要生活費 × " + J("efMonths") + " 個月 ≈ <b>" + fmtW(c.efNeed) + "</b>，" + (c.efGap > 0 ? "還差 <b>" + fmtW(c.efGap) + "</b>。" : "現金已經夠了。");
    case 4: return J("marry") === "yes" ? "預設 " + ageAt(4) + " 歲結婚（內政部平均初婚年齡）；婚禮花費可在結果頁的進階調整設定。" : J("marry") === "done" ? "已經發生的事不新增目標。" : "不新增結婚目標。";
    case 5: return J("child") === "yes" ? "學齡前花費、教育金先用範例程度，之後可以改。" : J("child") === "done" ? "孩子的日常花費已含在每月開銷裡。" : "不新增育兒目標。";
    case 6: return J("house") === "buy" ? "總價、頭期款、利率先用範例，縣市、坪數與買房年齡可在結果頁的進階調整修改。" : J("house") === "rent" ? "房租已含在每月開銷的固定成本裡。" : "房貸與房產請在結果頁的進階調整補填。";
    case 7: return "目前建議：<b>" + c.model.name + "</b>（能力、意願、可接受虧損三者取最保守；其他問卷題先用範例）。";
    case 8: return "依平均壽命，退休後大約還有 <b>" + Math.max(0, Math.round(G.life.lifeExp - J("retireAge"))) + "</b> 年（粗估）。";
  }
  return "";
}
function renderPanel(i) {
  const p = $("panel");
  if (i < 0 || i === panelDone) { p.classList.remove("on"); return; }
  const s = STOPS[i], q = s.q;
  let h = '<div class="k">第 ' + (i + 1) + " 站／共 " + N + " 站 · " + ageAt(i) + ' 歲</div><h2 id="g3PTitle">' + s.t + "</h2>";
  if (q && q.type === "choice") h += '<span class="ql">' + q.label + '</span><div class="opts" role="group" aria-label="' + q.label + '">' + q.opts.map(([v, l]) => optBtn(q.key, v, l)).join("") + "</div>";
  if (q && q.type === "ranges") {
    q.fields.forEach((f) => {
      const min = f.key === "retireAge" ? G.age + 1 : f.min, v = clamp(val(f.key), min, f.max), id = "g3Qr_" + f.key;
      h += '<label class="ql" for="' + id + '">' + f.label + '</label><div class="range"><input id="' + id + '" type="range" min="' + min + '" max="' + f.max + '" step="' + f.step + '" value="' + v + '" data-k="' + f.key + '"><output id="g3Qro_' + f.key + '" for="' + id + '">' + (f.money ? fmt(v) : v + (f.unit || "")) + "</output></div>";
    });
  }
  if (q && answered(i)) h += '<div class="res">' + resultHTML(i) + "</div>";
  if (!q) h += settleHTML();
  h += '<div class="acts">';
  if (q && q.type === "ranges" && !answered(i)) h += '<button type="button" class="btn main" data-act="ok">就這樣</button>';
  if (q && !answered(i)) h += '<button type="button" class="btn" data-act="def">先用範例</button>';
  if (!q) h += '<button type="button" class="btn main" data-act="result">查看詳細結果</button><button type="button" class="btn main" data-act="mail">將我的結果寄給我</button><button type="button" class="btn" data-act="again">回到起點重玩</button>';
  h += "</div>";
  if (i === 0) h += '<p class="note">旅程只問主問題；其他收入、負債等先用範例，可在結果頁的進階調整修改。</p>';
  p.innerHTML = h; p.classList.add("on");
  $("srStop").textContent = "到達第 " + (i + 1) + " 站：" + s.t;
}
function settleHTML() {
  const c = calc(), m = c.model, ev = [];
  if (val("marry") === "yes") ev.push("結婚（" + ageAt(4) + " 歲）");
  if (val("child") === "yes") ev.push("第一個孩子（" + ageAt(5) + " 歲）");
  if (val("house") === "buy") ev.push("買房（" + ageAt(6) + " 歲）");
  ev.push("退休（" + val("retireAge") + " 歲）");
  return '<div class="res">每月可存 <b>' + fmt(c.fcf) + "</b>　預備金缺口 <b>" + fmtW(c.efGap) + "</b><br>人生目標：" + ev.join("、") + "</div>" +
    '<p class="ql" style="margin:12px 0 0">建議配置：' + m.name + '</p><div class="alloc">' + ASSETS.map(([k, , col]) => '<span style="width:' + m.w[k] + "%;background:" + col + '"></span>').join("") + "</div>" +
    '<div class="legend">' + ASSETS.map(([k, n, col]) => '<span><i style="background:' + col + '"></i>' + n + " " + m.w[k] + "%</span>").join("") + "</div>" +
    '<p class="note" style="margin:12px 0 0">旅程得分 <b>' + GAME.score + "</b>：金幣 " + GAME.coin + " 枚、成長幣 " + GAME.grow + " 枚，閃過消費陷阱 " + GAME.dodge + " 個、踩到 " + GAME.hit + " 個。" +
    "成長幣越早拿越大：同一筆錢越早投入，複利的時間越長。得分只是小遊戲，不影響上面的試算。</p>";
}

function answer(pairs, done) {
  if (done && at >= 0) { panelDone = at; const a = document.activeElement; if (a && $("panel").contains(a)) a.blur(); }   // 明確作答：收起視窗，焦點移出隱藏的按鈕，W 可直接前進
  pairs.forEach(([k, v]) => { G = AAL.set(k, v); }); layout(); scene && scene.refresh(); readScroll();
}
$("panel").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.k) { const raw = b.dataset.v, v = isNaN(+raw) ? raw : +raw; return answer([[b.dataset.k, v]], true); }
  const i = at, q = i >= 0 && STOPS[i].q;
  if (b.dataset.act === "ok" && q && q.type === "ranges") answer(q.fields.map((f) => [f.key, +document.getElementById("g3Qr_" + f.key).value]), true);
  if (b.dataset.act === "def" && q) answer(keysOf(q).map((k) => [k, defOf(k)]), true);
  if (b.dataset.act === "again") { G = AAL.reset(); resetGame(); syncStart(); layout(); scene && scene.refresh(); root.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); }
  if (b.dataset.act === "result") { close(); AAL.showResults(); }   // 只有這個按鈕會打開下面的進階調整（D-2026-12-13-06）
  if (b.dataset.act === "mail") openMail(b);
});
$("panel").addEventListener("input", (e) => {
  const r = e.target; if (!r.dataset || !r.dataset.k || r.type !== "range") return;
  const q = at >= 0 && STOPS[at].q; if (!q || q.type !== "ranges") return;
  const f = q.fields.find((x) => x.key === r.dataset.k); if (!f) return;
  const v = +r.value;
  document.getElementById("g3Qro_" + f.key).textContent = f.money ? fmt(v) : v + (f.unit || "");
  if (isAns(f.key)) { G = AAL.set(f.key, v); shownKey = stateKey(); const res = $("panel").querySelector(".res"); if (res) res.innerHTML = resultHTML(at); scene && scene.refresh(); updateUIQuiet(); }
});
function updateUIQuiet() { const c = calc(); $("hudFcf").textContent = fmt(c.fcf); $("hudFcf").classList.toggle("neg", c.fcf < 0); }

// 開場：選角色、年齡（顯示目前存檔的性別與年齡）
function syncStart() {
  root.querySelectorAll(".chars button").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.g === G.gender)));
  $("age").value = G.age; $("ageOut").textContent = G.age + " 歲";
}
root.querySelectorAll(".chars button").forEach((b) => b.addEventListener("click", () => {
  G = AAL.setProfile({ gender: b.dataset.g, age: G.age }); syncStart(); scene && scene.setChar(); updateUI();
}));
$("age").addEventListener("input", (e) => { G = AAL.setProfile({ gender: G.gender, age: +e.target.value }); $("ageOut").textContent = G.age + " 歲"; updateUI(); });
// 出發：只捲到起始說明卡剛好離開畫面，練習金幣在前方，由玩家自己按 W 走過去吃
// （2026-12-13 使用者：原本自動滑到第 1 站，金幣都在身後吃不到）
$("go").addEventListener("click", () => { layout(); root.scrollTo({ top: root.querySelector(".start").offsetHeight + 8, behavior: reduce ? "auto" : "smooth" }); });

// 拖曳：滑鼠左右拖曳＝環顧（上下用滾輪或 W／S）。
// 手指（2026-12-13 使用者指定）：往下拉（往自己拉）＝前進、往上推＝後退、左右滑＝環顧；放開後依速度再滑行一小段。
// 這和一般網頁「往上滑才往下捲」相反，所以觸控時整個捲軸區由程式接手（CSS touch-action: none）。
const LOOK = { dir: 0, yaw: 0 }, DRAG_K = .006, TOUCH_K = 3;   // TOUCH_K：手指移動 1px＝捲動 3px
const noDrag = (el) => el && el.closest && el.closest(".panel, .g3-modal, .g3-talk, .g3-talkhint, button, input, select, a, label");
let drag = null, glideV = 0, gliding = false;   // drag：{ id, x, y, t, v, mode: "wait" | "look" | "walk" }
function glide(now) {   // 放開手指後的慣性前進
  if (!gliding || !isOpen) return;
  const dt = Math.min(.05, (now - glide.last) / 1000); glide.last = now;
  glideV *= Math.exp(-dt * 4); if (Math.abs(glideV) < 30) { gliding = false; return; }
  root.scrollBy(0, glideV * dt); requestAnimationFrame(glide);
}
addEventListener("pointerdown", (e) => {
  if (!isOpen || e.button !== 0 || noDrag(e.target) || !root.contains(e.target)) return;
  gliding = false;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: performance.now(), t: performance.now(), v: 0, mode: e.pointerType === "mouse" ? "look" : "wait" };
  if (e.pointerType === "mouse") { e.preventDefault(); document.documentElement.classList.add("dragging"); }
});
addEventListener("pointermove", (e) => {
  if (!isOpen || !drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now();
  if (drag.mode === "wait") { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; drag.mode = Math.abs(dx) > Math.abs(dy) ? "look" : "walk"; }
  if (drag.mode === "look") LOOK.yaw += dx * DRAG_K;
  else { const d = dy * TOUCH_K; root.scrollBy(0, d); const dt = Math.max(1, now - drag.t) / 1000; drag.v = drag.v * .6 + (d / dt) * .4; }
  drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
});
const endDrag = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (e.type === "pointerup" && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8 && performance.now() - drag.t0 < 350) jump();   // 點一下畫面＝跳
  if (drag.mode === "walk" && !reduce && performance.now() - drag.t < 80) { glideV = drag.v; gliding = true; glide.last = performance.now(); requestAnimationFrame(glide); }
  drag = null; document.documentElement.classList.remove("dragging");
};
addEventListener("pointerup", endDrag); addEventListener("pointercancel", endDrag);
// 滑鼠滾輪：固定定位的元素（畫布、資訊列等）的滾輪事件不會自動交給疊層捲動，這裡手動轉送；題目面板自己能捲時讓它捲
root.addEventListener("wheel", (e) => {
  if (!isOpen || e.ctrlKey || e.target.closest("#g3Track")) return;
  const pn = e.target.closest(".panel"); if (pn && pn.scrollHeight > pn.clientHeight + 1) return;
  e.preventDefault(); root.scrollBy(0, e.deltaY * (e.deltaMode === 1 ? 16 : 1));
}, { passive: false });
// 鍵盤：W／S 前進後退（等於往下／往上捲動），A／D 左右環顧；← → 同 A／D（焦點在滑桿上時讓給滑桿）。
// 用 e.code 判斷實體按鍵位置，開著中文輸入法也能用。還沒回答的站後面沒有捲軸，所以 W 會停在站上。只在疊層開著時作用。
const KEYMAP = { KeyW: "F", KeyS: "B", KeyA: "L", KeyD: "R", ArrowLeft: "L", ArrowRight: "R" };
const KEYS = new Set(); let MOVE = 0, moving = false, lastM = 0;
function syncKeys() {
  LOOK.dir = (KEYS.has("L") ? 1 : 0) - (KEYS.has("R") ? 1 : 0);
  MOVE = (KEYS.has("F") ? 1 : 0) - (KEYS.has("B") ? 1 : 0);
  if (MOVE && !moving) { moving = true; lastM = performance.now(); requestAnimationFrame(moveStep); }
}
const WALK_SEC = 1.8;   // 每一段路（不含停站區）按住 W 約 1.8 秒走完（2026-12-13 使用者先要 1 秒，後來覺得太快再放慢）
function moveStep(now) {   // 各段長度不同，所以依目前這段換算
  if (!MOVE || !isOpen) { moving = false; return; }
  const dt = Math.min(.5, (now - lastM) / 1000); lastM = now;   // 掉幀時照實際時間補足距離
  let i = 0; while (i < segOff.length - 1 && root.scrollTop >= segOff[i] + segLen[i]) i++;
  const walkLen = Math.max(innerHeight * .5, (segLen[i] || innerHeight) - DWELL_VH * innerHeight);
  root.scrollBy(0, MOVE * walkLen * dt / WALK_SEC);
  requestAnimationFrame(moveStep);
}
const FOCUSABLE = "button, input, a[href], [tabindex]:not([tabindex='-1'])";
addEventListener("keydown", (e) => {
  if (!isOpen) return;
  if (e.code === "Escape") { e.preventDefault(); if (talkOpen >= 0) closeTalk(); else close(); return; }
  if (e.code === "KeyK" && !e.repeat && talkNear >= 0) {   // K＝和旁邊的角色說話（再按一次關閉）
    const t = e.target; if (t && t.tagName === "INPUT" && t.type !== "range") return;
    e.preventDefault(); talkNext(); return;
  }
  if (e.code === "KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {   // M＝靜音／開聲音
    const t = e.target; if (t && (t.tagName === "TEXTAREA" || (t.tagName === "INPUT" && t.type !== "range"))) return;
    e.preventDefault(); SND.toggle(); return;
  }
  if (e.code === "Tab") {   // 焦點留在疊層內
    const list = [...root.querySelectorAll(FOCUSABLE)].filter((el) => !el.disabled && el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
    if (!list.length) return;
    const first = list[0], last = list[list.length - 1], cur = document.activeElement;
    if (!root.contains(cur)) { e.preventDefault(); first.focus(); }
    else if (e.shiftKey && cur === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && cur === last) { e.preventDefault(); first.focus(); }
    return;
  }
  if (e.code === "Space") {
    // 空白鍵在遊戲裡一律＝跳（2026-12-13 使用者回報：焦點停在「出發」按鈕時，空白鍵會再按一次出發、被拉回第一站，看起來像倒退）。
    // 只有在打字的欄位（信箱、文字框、下拉選單、勾選框）或寄信視窗開著時讓給它們；按鈕改用 Enter 觸發。
    const t = e.target, typing = t && t.closest && (t.closest("textarea, select, .g3-modal") || (t.tagName === "INPUT" && t.type !== "range"));
    if (typing) return;
    e.preventDefault(); if (!e.repeat) jump(); return;
  }
  const k = KEYMAP[e.code]; if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
  const tag = e.target && e.target.tagName;
  if (tag === "TEXTAREA" || (tag === "INPUT" && e.target.type !== "range") || (tag === "INPUT" && e.code.startsWith("Arrow"))) return;
  KEYS.add(k); e.preventDefault(); syncKeys();
});
addEventListener("keyup", (e) => { const k = KEYMAP[e.code]; if (k) { KEYS.delete(k); syncKeys(); } });
addEventListener("blur", () => { KEYS.clear(); syncKeys(); drag = null; document.documentElement.classList.remove("dragging"); });

function jump() { scene && scene.jump(); }

let ticking = false;
root.addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; if (isOpen) readScroll(); }); } }, { passive: true });
addEventListener("resize", () => { if (!isOpen) return; layout(); readScroll(); scene && scene.resize(); });

/* ---------- 開啟／關閉 ---------- */
function open() {
  if (isOpen) return;
  G = AAL.get();
  isOpen = true;
  root.hidden = false;
  document.documentElement.classList.add("j3d-open");
  syncStart(); layout();
  root.scrollTop = savedTop; readScroll();
  if (!sceneStarted) startScene();
  else if (scene) { scene.setChar(); scene.resize(); scene.resume(); }
  SND.music(true);   // 打開旅程（點按鈕＝使用者操作）就開始背景音樂
  (root.scrollTop < 10 ? $("startTitle") : root).focus({ preventScroll: true });
}
function close() {
  if (!isOpen) return;
  savedTop = root.scrollTop;
  isOpen = false; KEYS.clear(); syncKeys(); drag = null; gliding = false;
  document.documentElement.classList.remove("dragging", "j3d-open");
  root.hidden = true;
  scene && scene.pause();
  SND.music(false); SND.stopVoice();
  if (opener && opener.isConnected) { try { opener.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ } }
}
$("exit").addEventListener("click", close);
// 正式頁的「開始人生旅程」「玩人生旅程」按鈕：捕獲階段攔下，避免 app.js 的捲動
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-intro-go="journey"], #jOpen');
  if (!b) return;
  e.preventDefault(); e.stopPropagation(); opener = b; open();
}, true);
window.AAL_JOURNEY = { open, close };

/* ---------- 3D 場景（第一次開啟才建立） ---------- */
const hasGL = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } })();
function startScene() {
  sceneStarted = true;
  if (!hasGL) { root.classList.add("no-gl"); return; }
  buildScene().then((s) => { scene = s; scene.refresh(); scene.resize(); if (isOpen) scene.resume(); }).catch((e) => { console.error(e); root.classList.add("no-gl"); });
}

/* ---------- 3D 場景 ---------- */
async function buildScene() {
  const THREE = await import("three");
  const cv = $("gl"), narrow = () => innerWidth <= 720, LITE = narrow();
  const renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: devicePixelRatio < 2, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, LITE ? 1.5 : 2));
  renderer.setSize(innerWidth, innerHeight, false);
  const sc = new THREE.Scene();
  sc.fog = new THREE.Fog("#CFE7F2", 35, 150);
  const cam = new THREE.PerspectiveCamera(LITE ? 62 : 52, innerWidth / innerHeight, .1, 420);
  const hemi = new THREE.HemisphereLight("#CFE7F2", "#2A4A33", 1.2); sc.add(hemi);
  const sun = new THREE.DirectionalLight("#FFF1DC", 1.7); sun.position.set(-20, 30, 10); sc.add(sun);
  const UP = new THREE.Vector3(0, 1, 0), o = new THREE.Object3D();
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  /* 天空：上下兩色漸層的天球，顏色依人生階段（道路位置）變化 */
  const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color() }, bot: { value: new THREE.Color() } },
    vertexShader: "varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "uniform vec3 top; uniform vec3 bot; varying float h; void main(){ gl_FragColor = vec4(mix(bot, top, pow(clamp(h, 0.0, 1.0), 0.55)), 1.0);\n#include <colorspace_fragment>\n}" });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 16), skyMat); sc.add(sky);
  // 清晨（出發）→ 白天 → 黃昏（退休）→ 入夜（結算）
  const KEYS = [
    { p: -1, top: "#3A5680", bot: "#F3B892", sun: "#FFC29A", si: 1.1, hi: .85, n: .25 },
    { p: 1.5, top: "#4D8BC9", bot: "#CFE7F2", sun: "#FFF1DC", si: 1.7, hi: 1.2, n: 0 },
    { p: 5.5, top: "#3F7EC2", bot: "#D6EBF2", sun: "#FFFFFF", si: 1.8, hi: 1.25, n: 0 },
    { p: 7.6, top: "#5A6FA8", bot: "#F5C690", sun: "#FFC27A", si: 1.4, hi: 1, n: 0 },
    { p: 8.2, top: "#2E356E", bot: "#EE8558", sun: "#FF8A50", si: 1, hi: .8, n: .2 },
    { p: 9, top: "#060B18", bot: "#1C2848", sun: "#8FA8FF", si: .35, hi: .5, n: 1 }
  ].map((k) => Object.assign(k, { top: new THREE.Color(k.top), bot: new THREE.Color(k.bot), sun: new THREE.Color(k.sun) }));
  const STORM_TOP = new THREE.Color("#3B4652"), STORM_BOT = new THREE.Color("#6E7780");
  const cA = new THREE.Color(), cB = new THREE.Color();
  let night = 0;
  function setSky(pos) {
    let j = 0; while (j < KEYS.length - 2 && pos > KEYS[j + 1].p) j++;
    const a = KEYS[j], b = KEYS[j + 1], f = clamp((pos - a.p) / (b.p - a.p), 0, 1), w = Math.exp(-Math.pow(pos - 7, 2) * 2.5) * .75;   // 市場風暴附近轉陰
    cA.copy(a.top).lerp(b.top, f).lerp(STORM_TOP, w); cB.copy(a.bot).lerp(b.bot, f).lerp(STORM_BOT, w);
    skyMat.uniforms.top.value.copy(cA); skyMat.uniforms.bot.value.copy(cB); sc.fog.color.copy(cB); hemi.color.copy(cB);
    sun.color.copy(a.sun).lerp(b.sun, f); sun.intensity = (a.si + (b.si - a.si) * f) * (1 - .45 * w); hemi.intensity = a.hi + (b.hi - a.hi) * f;
    night = a.n + (b.n - a.n) * f;
  }

  /* 道路：平緩蜿蜒的曲線，各站平均分布；右側平行快速道路、左側高架捷運 */
  const pts = []; for (let j = 0; j <= 16; j++) pts.push(new THREE.Vector3(Math.sin(j * .85) * 9 + Math.sin(j * .31) * 6, 0, -j * 13));
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal"), CLEN = curve.getLength();
  const U = STOPS.map((_, i) => .07 + i * (.86 / (N - 1)));
  const frame = (u) => { const p = curve.getPointAt(clamp(u, 0, 1)), t = curve.getTangentAt(clamp(u, 0, 1)), s = new THREE.Vector3().crossVectors(t, UP).normalize(); return { p, t, s }; };
  const uOf = (pos) => { if (pos <= -1) return .012; if (pos < 0) return .012 + (U[0] - .012) * (pos + 1); const i = Math.floor(pos); if (i >= N - 1) return U[N - 1]; return U[i] + (U[i + 1] - U[i]) * (pos - i); };
  const along = (u, off, y = 0) => { const { p, t, s } = frame(u); return { p: p.clone().addScaledVector(s, off).setY(y), t, s }; };
  const HWY = 15, MRT = -24;
  function ribbon(off, w, y, color, M = 500) {
    const pos = [], idx = [];
    for (let j = 0; j <= M; j++) { const { p, s } = frame(j / M); const c = p.clone().addScaledVector(s, off); pos.push(c.x + s.x * w, y, c.z + s.z * w, c.x - s.x * w, y, c.z - s.z * w);
      if (j < M) { const a = j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: .95, side: THREE.DoubleSide })); sc.add(m); return m;
  }
  ribbon(0, 2.3, .02, "#3B4A50", 700); ribbon(HWY, 3, .02, "#454F55");
  const dashes = (off, n, color) => { const d = new THREE.InstancedMesh(new THREE.PlaneGeometry(.16, 1.1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color }), n);
    for (let j = 0; j < n; j++) { const { p, t } = along((j + .5) / n, off, .04); o.position.copy(p); o.rotation.set(0, Math.atan2(t.x, t.z), 0); o.scale.setScalar(1); o.updateMatrix(); d.setMatrixAt(j, o.matrix); } sc.add(d); };
  dashes(0, 120, "#E3ECE8"); dashes(HWY, 120, "#F2D27A");

  // 地面：道路、快速道路、捷運沿線平坦，離得越遠起伏越大
  const corridor = []; for (let j = 0; j <= 140; j++) { const { p, s } = frame(j / 140); corridor.push(p, p.clone().addScaledVector(s, HWY), p.clone().addScaledVector(s, MRT)); }
  const distC = (x, z) => { let d = 1e9; for (const q of corridor) { const dx = x - q.x, dz = z - q.z, e = dx * dx + dz * dz; if (e < d) d = e; } return Math.sqrt(d); };
  const hill = (x, z) => Math.sin(x * .05) * Math.cos(z * .045) * 5 + Math.sin(x * .13 + z * .07) * 1.6 + 1.6;
  const H = (x, z, d = distC(x, z)) => hill(x, z) * THREE.MathUtils.smoothstep(d, 5, 24) - .06;
  const ground = new THREE.PlaneGeometry(300, 320, LITE ? 80 : 120, LITE ? 90 : 140).rotateX(-Math.PI / 2); ground.translate(0, 0, -100);
  const gp = ground.attributes.position, gcol = [], cLow = new THREE.Color("#3C7A4E"), cHigh = new THREE.Color("#7DAF63"), tmp = new THREE.Color();
  for (let v = 0; v < gp.count; v++) { const x = gp.getX(v), z = gp.getZ(v), h = H(x, z); gp.setY(v, h); tmp.copy(cLow).lerp(cHigh, clamp(h / 7, 0, 1)); gcol.push(tmp.r, tmp.g, tmp.b); }
  ground.setAttribute("color", new THREE.Float32BufferAttribute(gcol, 3)); ground.computeVertexNormals();
  sc.add(new THREE.Mesh(ground, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: true })));

  // 樹：低多邊形圓錐，避開道路與捷運
  const TREES = LITE ? 130 : 260;
  const cone = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 2.6, 6).translate(0, 2.1, 0), new THREE.MeshStandardMaterial({ flatShading: true, roughness: .9 }), TREES);
  const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.16, .2, 1, 5).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: "#5A4632" }), TREES);
  const greens = ["#2E7D5B", "#3F9B6E", "#25664B", "#57A97A"].map((c) => new THREE.Color(c));
  for (let j = 0, n = 0; n < TREES && j < 5000; j++) {
    const x = (rnd() - .5) * 150, z = 10 - rnd() * 230, d = distC(x, z); if (d < 5.5) continue;
    o.position.set(x, H(x, z, d), z); o.rotation.set(0, rnd() * 6, 0); o.scale.setScalar(.7 + rnd() * .9); o.updateMatrix(); cone.setMatrixAt(n, o.matrix); trunk.setMatrixAt(n, o.matrix); cone.setColorAt(n, greens[n % 4]); n++; }
  sc.add(cone, trunk);
  // 星空：入夜才出現
  const stars = new THREE.BufferGeometry(), sp = [];
  for (let j = 0; j < 500; j++) { const a = rnd() * Math.PI * 2, b = rnd() * .45 + .1, r = 300; sp.push(Math.cos(a) * Math.cos(b) * r, Math.sin(b) * r, Math.sin(a) * Math.cos(b) * r); }
  stars.setAttribute("position", new THREE.Float32BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({ color: "#E6F2FF", size: 1.1, fog: false, transparent: true, opacity: 0 }), starPts = new THREE.Points(stars, starMat); sc.add(starPts);

  /* 圖片與文字材質 */
  const loader = new THREE.TextureLoader(), texCache = {};
  const tex = (url) => texCache[url] || (texCache[url] = loader.load(url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; fitAll(); }));
  const sprites = [];   // 依圖片比例調整寬度
  function makeSprite(url, height) { const m = new THREE.SpriteMaterial({ map: tex(url), transparent: true, alphaTest: .04, fog: true }); const s = new THREE.Sprite(m); s.center.set(.5, 0); s.userData.h = height; sprites.push(s); fit(s); return s; }
  function fit(s) { const img = s.material.map && s.material.map.image; const r = img && img.width ? img.width / img.height : .6; s.scale.set(s.userData.h * r, s.userData.h, 1); }
  function fitAll() { sprites.forEach(fit); }
  function canvasTex(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData = { c, draw }; return t; }
  const FONT = '"Noto Sans TC", "Microsoft JhengHei", sans-serif';
  function label(text, height = .42, cw = 512) {   // 名牌：深色圓角底＋白字，永遠面向鏡頭；text 可以是函式（內容會變的名牌，改完呼叫 s.userData.redraw()）
    const txt = () => typeof text === "function" ? text() : text;
    const t = canvasTex(cw, 96, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = "rgba(7,11,13,.82)"; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 40); g.fill(); g.fillStyle = "#E8F0EE"; g.font = "500 46px " + FONT; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(txt(), w / 2, h / 2 + 2); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.center.set(.5, 0); s.scale.set(height * cw / 96, height, 1);
    s.userData.redraw = () => { const u = t.userData; u.draw(u.c.getContext("2d"), u.c.width, u.c.height); t.needsUpdate = true; }; return s;
  }
  const radial = (stops) => { const t = canvasTex(64, 64, (g) => { const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); stops.forEach(([o2, c]) => gr.addColorStop(o2, c)); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }); return t; };
  const shadowTex = radial([[0, "rgba(0,0,0,.5)"], [1, "rgba(0,0,0,0)"]]);
  const blob = (r) => new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2).rotateX(-Math.PI / 2).translate(0, .03, 0), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  const std = (color, extra = {}) => new THREE.MeshStandardMaterial(Object.assign({ color, flatShading: true, roughness: .8 }, extra));
  const box = (w, h, d, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); return m; };

  /* 站點：路面光圈＋路旁浮動圖示＋依答案出現的場景物件 */
  const stops = STOPS.map((s, i) => {
    const { p, t, s: side } = frame(U[i]), g = new THREE.Group();
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.5, 1.85, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#8FA3A6", transparent: true, opacity: .45 }));
    ring.position.set(p.x, .05, p.z); g.add(ring);
    const sign = new THREE.Group(); sign.position.copy(p.clone().addScaledVector(side, -3.4).addScaledVector(t, 1.2));
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.07, .07, 2.4, 6).translate(0, 1.2, 0), std("#8FA3A6"));
    const icon = makeSprite("img/icons/" + s.icon + ".webp", 1.6); icon.position.y = 2.3;
    sign.add(post, icon, blob(.6)); g.add(sign);
    const props = new THREE.Group(); props.position.copy(p.clone().addScaledVector(side, -6.2).addScaledVector(t, -.5)); g.add(props);
    sc.add(g);
    return { ring, icon, props, side, t, p };
  });

  /* 角色：背面兩張走路圖交替；每步左右擺、上下彈、落地揚起灰塵；身旁的光球代表累積存款 */
  const hero = new THREE.Group(), heroShadow = blob(.75);
  let heroSprite = null, walkA = null, walkB = null;
  function setChar() {
    walkA = tex("img/characters/" + charName() + "/01-back.webp"); walkB = tex("img/characters/" + charName() + "/02-back-walk.webp");
    if (!heroSprite) { heroSprite = makeSprite("img/characters/" + charName() + "/01-back.webp", 2.3); hero.add(heroSprite); }
    heroSprite.material.map = walkA; heroSprite.material.needsUpdate = true; fit(heroSprite);
    refresh();
  }
  hero.add(heroShadow); sc.add(hero);
  const orbTex = radial([[0, "rgba(255,255,255,1)"], [.25, "rgba(160,255,215,.9)"], [1, "rgba(91,227,176,0)"]]);
  const orb = new THREE.Sprite(new THREE.SpriteMaterial({ map: orbTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sc.add(orb);
  // 光球名牌直接寫出金額（示意：現金＋每月可存 × 經過月數），走路時隨年齡更新
  let orbText = "累積存款";
  const orbLabel = label(() => orbText, .34, 720); sc.add(orbLabel);
  const dustTex = radial([[0, "rgba(235,225,205,.9)"], [1, "rgba(235,225,205,0)"]]);
  const dust = Array.from({ length: 14 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dustTex, transparent: true, depthWrite: false, opacity: 0 })); s.userData.life = 0; sc.add(s); return s; });
  let dustI = 0;
  function puff(pos, side, sign) { const s = dust[dustI++ % dust.length]; s.position.copy(pos).addScaledVector(side, .22 * sign).setY(.1); s.userData.life = 1; s.scale.setScalar(.3); }

  /* 依答案更新的物件 */
  const gold = new THREE.MeshStandardMaterial({ color: "#E0BC4E", metalness: .6, roughness: .35 });
  const coinGeo = new THREE.CylinderGeometry(.42, .42, .14, 18);
  function clearProps(i) {   // 移除舊物件並釋放材質，避免每次回答都累積
    const g = stops[i].props;
    g.traverse((m) => { if (m === g) return; if (m.isSprite) { const k = sprites.indexOf(m); if (k >= 0) sprites.splice(k, 1); }
      if (m.material && m.material !== gold) m.material.dispose(); if (m.geometry && m.geometry !== coinGeo && !m.isSprite) m.geometry.dispose(); });
    while (g.children.length) g.remove(g.children[0]);
  }
  function house(rent) {
    const g = new THREE.Group();
    if (rent) { g.add(box(2.6, 5.5, 2.4, std("#7E8F96"), 0, 2.75)); g.add(box(2.62, 5, 2.42, new THREE.MeshBasicMaterial({ color: "#F3D27A", wireframe: true, transparent: true, opacity: .3 }), 0, 2.8)); }
    else { g.add(box(3, 2, 2.6, std("#E8DCC6"), 0, 1));
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.5, 1.5, 4).rotateY(Math.PI / 4).translate(0, 2.75, 0), std("#B0603F")); g.add(roof);
      const door = new THREE.Mesh(new THREE.PlaneGeometry(.6, 1), new THREE.MeshBasicMaterial({ color: "#5A4632" })); door.position.set(0, .5, 1.31); g.add(door); }
    return g;
  }
  function refresh() {
    const c = calc();
    stops.forEach((s, i) => { const done = answered(i) && STOPS[i].q; s.ring.material.opacity = done ? .95 : .45; s.ring.material.color.set(done ? "#5BE3B0" : "#8FA3A6"); });
    clearProps(1); { const n = clamp(Math.round(val("cash") / 100000), 1, 30), g = stops[1].props;   // 現金：每 10 萬一枚金幣
      for (let j = 0; j < n; j++) { const m = new THREE.Mesh(coinGeo, gold), col = j % 3; m.position.set((col - 1) * 1, .07 + Math.floor(j / 3) * .15, (col % 2) * .3); g.add(m); } g.add(blob(1.8)); }
    clearProps(2); { const g = stops[2].props, k = 3.2 / 80000;   // 收入與開銷兩根柱子
      [[val("income"), "#5BE3B0", -.8], [val("income") - c.fcf, "#F2A65A", .8]].forEach(([v, col, x]) => { const h = Math.max(.15, v * k);
        g.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, h, 1.1).translate(x, h / 2, 0), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .25 }))); }); g.add(blob(1.8)); }
    clearProps(3); stops[3].props.add(makeSprite("img/icons/04-piggy-umbrella.webp", 1.6 + val("efMonths") * .22), blob(1.4));   // 撲滿：月數越多越大
    [[4, "marry", ["yes", "done"]], [5, "child", ["yes", "done"]], [8, "retireAge", null]].forEach(([i, k, ok]) => { clearProps(i);
      if (isAns(k) && (!ok || ok.includes(G[k]))) stops[i].props.add(makeSprite("img/characters/" + charName() + "/" + STOPS[i].art + ".webp", 3), blob(1.2)); });
    clearProps(6); if (isAns("house")) { const hs = G.house; stops[6].props.add(house(hs === "rent")); if (hs !== "rent") { const a = makeSprite("img/characters/" + charName() + "/07-home.webp", 2.6); a.position.set(2.6, 0, 1.4); stops[6].props.add(a); } }
    clearProps(7); { const w = val("w1"), pose = !isAns("w1") ? "08-market-drop" : w <= 1 ? "06-worried" : w === 2 ? "08-market-drop" : "08-thumbs-up";
      stops[7].props.add(makeSprite("img/characters/" + charName() + "/" + pose + ".webp", 3), blob(1.2)); }
    clearProps(9); { const m = c.model, g = stops[9].props;   // 結算：配置柱
      ASSETS.forEach(([k, , col], j) => { const h = Math.max(.1, m.w[k] / 100 * 6); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, h, 18).translate((j - 2) * 1.15, h / 2, 0), new THREE.MeshStandardMaterial({ color: col, roughness: .5 }))); });
      const flag = makeSprite("img/icons/10-finish-flag.webp", 2.2); flag.position.set(3.4, 0, -1); g.add(flag); }
  }

  /* 背景 1：快速道路上的機車與公車（兩個方向） */
  const vehicles = [];
  const scooter = (col) => { const g = new THREE.Group(); g.add(box(.4, .4, 1.3, std(col), 0, .55)); const wm = std("#1C2226");
    [-.5, .5].forEach((z) => g.add(new THREE.Mesh(new THREE.CylinderGeometry(.24, .24, .14, 10).rotateZ(Math.PI / 2).translate(0, .25, z), wm)));
    g.add(box(.38, .6, .3, std("#3B4A6B"), 0, 1.05, -.15)); g.add(new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6).translate(0, 1.5, -.12), std(col))); return g; };
  const bus = () => { const g = new THREE.Group(); g.add(box(1.5, 1.7, 5, std("#2F7D63"), 0, 1.15)); g.add(box(1.54, .55, 4.6, std("#1E2B30", { roughness: .3 }), 0, 1.45));
    g.add(box(1.5, .12, 5, std("#F2D27A"), 0, .45)); const wm = std("#1C2226"); [-1.6, 1.6].forEach((z) => g.add(new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 1.56, 10).rotateZ(Math.PI / 2).translate(0, .35, z), wm))); return g; };
  const NV = LITE ? 5 : 10, cols = ["#D94F4F", "#F2F2F2", "#4F7FD9", "#F2A65A", "#5BE3B0"];
  for (let j = 0; j < NV; j++) { const isBus = j % 3 === 2, m = isBus ? bus() : scooter(cols[j % cols.length]), dir = j % 2 ? 1 : -1;
    vehicles.push({ m, dir, lane: dir * 1.4, u: rnd(), v: (isBus ? 7 : 10 + rnd() * 3) / CLEN }); sc.add(m); }

  /* 背景 2：高架捷運（橋墩、軌道、三節列車） */
  const deckY = 6.5; ribbon(MRT, 1.2, deckY, "#9AA6AA");
  const pier = new THREE.InstancedMesh(new THREE.BoxGeometry(.7, 1, .7).translate(0, .5, 0), std("#AEB8BB"), 46);
  for (let j = 0; j < 46; j++) { const { p } = along((j + .5) / 46, MRT); const gy = H(p.x, p.z); o.position.set(p.x, gy, p.z); o.rotation.set(0, 0, 0); o.scale.set(1, deckY - gy, 1); o.updateMatrix(); pier.setMatrixAt(j, o.matrix); }
  sc.add(pier);
  const train = Array.from({ length: 3 }, () => { const g = new THREE.Group(); g.add(box(1.5, 1.6, 4.4, std("#E8ECEE", { roughness: .4 }), 0, .8)); g.add(box(1.54, .45, 4.2, std("#1E2B30", { roughness: .2 }), 0, 1.05)); g.add(box(1.54, .14, 4.4, std("#2E9C8E"), 0, .35)); sc.add(g); return g; });
  let trainU = 0;

  /* 背景 3：陶朱隱園（買房站遠景）：樓板逐層旋轉、整棟扭轉約 90 度，外圍有綠化；只當地標，不標價格 */
  const tower = new THREE.Group();
  { const FL = 21, slab = new THREE.InstancedMesh(new THREE.BoxGeometry(8, .35, 5), std("#E9EEF0", { roughness: .5 }), FL * 2);
    const glass = new THREE.InstancedMesh(new THREE.BoxGeometry(7.6, .95, 4.6), std("#6F9FBF", { roughness: .15, metalness: .3 }), FL * 2);
    const green = new THREE.InstancedMesh(new THREE.BoxGeometry(8.2, .3, .5), std("#4C8F55"), FL * 2);
    for (let k = 0; k < FL; k++) { const rot = k / (FL - 1) * Math.PI / 2;
      [-1, 1].forEach((sgn, q) => { const idx = k * 2 + q, cx = Math.cos(rot) * 3 * sgn, cz = -Math.sin(rot) * 3 * sgn;
        o.position.set(cx, k * 1.35, cz); o.rotation.set(0, rot, 0); o.scale.setScalar(1); o.updateMatrix(); slab.setMatrixAt(idx, o.matrix);
        o.position.y = k * 1.35 + .65; o.updateMatrix(); glass.setMatrixAt(idx, o.matrix);
        o.position.set(cx + Math.sin(rot) * 2.6 * sgn, k * 1.35 + .3, cz + Math.cos(rot) * 2.6 * sgn); o.updateMatrix(); green.setMatrixAt(idx, o.matrix); }); }
    tower.add(slab, glass, green, new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, FL * 1.35 + 1, 12).translate(0, FL * 1.35 / 2, 0), std("#C9D2D6")));
    const { p, t, s } = frame(U[6]), tp = p.clone().addScaledVector(s, -25).addScaledVector(t, 70); tower.position.set(tp.x, H(tp.x, tp.z), tp.z); tower.scale.setScalar(1.1); sc.add(tower);
    // 周圍幾棟一般大樓，讓地標看起來在城市裡
    for (let j = 0; j < 6; j++) { const hgt = 8 + rnd() * 14, b = box(5, hgt, 5, std(["#B9C3C7", "#9FAAB0", "#CDBFAF"][j % 3]), 0, hgt / 2);
      const bp = tp.clone().addScaledVector(t, (j - 2.5) * 9).addScaledVector(s, -8 - rnd() * 12); b.position.x = bp.x; b.position.z = bp.z; b.position.y += H(bp.x, bp.z); sc.add(b); } }

  /* 背景 4：市場風暴站——烏雲、雨、股價看板跑馬燈（示意）、戰機與坦克（無國籍標誌） */
  const P7 = stops[7];
  const rain = (() => { const g = new THREE.BufferGeometry(), a = []; for (let j = 0; j < 700; j++) a.push((rnd() - .5) * 18, rnd() * 10, (rnd() - .5) * 18); g.setAttribute("position", new THREE.Float32BufferAttribute(a, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ color: "#9FC3D8", size: .04, transparent: true, opacity: .55, depthWrite: false })); m.position.copy(P7.p).setY(0); sc.add(m); return m; })();
  const clouds = new THREE.Group(), cm = std("#56616B", { roughness: 1 });
  for (let j = 0; j < 9; j++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.6 + rnd() * 1.4, 0), cm); b.position.set((rnd() - .5) * 12, 7 + rnd() * 1.5, (rnd() - .5) * 8); clouds.add(b); }
  clouds.position.copy(P7.p); sc.add(clouds);
  let tickX = 0; const TICK = ["示意股價", "▼ 2.3%", "▼ 4.1%", "▼ 1.8%", "▼ 6.7%", "▼ 3.2%", "▼ 5.5%", "▼ 0.9%"].join("　　");
  const tickTex = canvasTex(1024, 192, (g, w, h) => { g.fillStyle = "#05090A"; g.fillRect(0, 0, w, h); g.fillStyle = "#2BD66B"; g.font = "700 96px " + FONT; g.textBaseline = "middle";
    const tw = g.measureText(TICK + "　　").width; for (let x = -tickX % tw; x < w; x += tw) g.fillText(TICK + "　　", x, h / 2 + 6); });
  const ticker = new THREE.Group(); { const scr = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.125), new THREE.MeshBasicMaterial({ map: tickTex, toneMapped: false })); scr.position.y = 2.6;
    const frm = box(6.3, 1.4, .2, std("#2A3236"), 0, 2.6, -.12); const legs = [-2.6, 2.6].map((x) => box(.18, 2.2, .18, std("#2A3236"), x, 1.1, -.12)); ticker.add(scr, frm, ...legs);
    const bp = P7.p.clone().addScaledVector(P7.side, -9).addScaledVector(P7.t, 11); ticker.position.copy(bp); ticker.lookAt(P7.p.x, 0, P7.p.z); sc.add(ticker); }
  const jetMat = std("#7D8A94", { roughness: .4, metalness: .4 });
  const jet = () => { const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.ConeGeometry(.35, 3.4, 8).rotateX(Math.PI / 2), jetMat)); g.add(box(3.2, .07, 1.1, jetMat, 0, 0, .3)); g.add(box(1.4, .06, .5, jetMat, 0, 0, -1.4)); g.add(box(.06, .8, .6, jetMat, 0, .4, -1.4)); return g; };
  const jets = [jet(), jet(), jet()]; jets.forEach((j) => sc.add(j));
  const tank = () => { const g = new THREE.Group(), olive = std("#5E6B45"), dark = std("#2E3326"); g.add(box(2.2, .7, 3.6, olive, 0, .75)); g.add(box(.5, .55, 3.8, dark, -1.05, .3)); g.add(box(.5, .55, 3.8, dark, 1.05, .3));
    g.add(box(1.4, .55, 1.7, olive, 0, 1.35, -.1)); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, 2.4, 6).rotateX(Math.PI / 2).translate(0, 1.4, 1.8), dark)); return g; };
  const tanks = [tank(), tank()]; tanks.forEach((k) => sc.add(k));

  /* 路邊：虛構角色（佔位）與小知識看板 */
  // 路邊角色：全部用插圖（真人三位由使用者以 Gemini 產生；虛構路人七位以 Hugging Face Z-Image-Turbo 產生），各自有小動作
  const MOVES = {
    wave: (spr, tt, i) => { spr.material.rotation = Math.sin(tt * 3 + i) * .07; spr.position.y = Math.abs(Math.sin(tt * 3 + i)) * .06; },
    idle: (spr, tt, i) => { spr.position.y = Math.abs(Math.sin(tt * 1.6 + i)) * .04; spr.material.rotation = Math.sin(tt * .8 + i) * .02; },
    engine: (spr, tt) => { spr.position.y = Math.abs(Math.sin(tt * 38)) * .025; spr.material.rotation = Math.sin(tt * 2) * .015; },   // 機車怠速抖動
    dance: (spr, tt) => { spr.material.rotation = Math.sin(tt * 2.4) * .16; spr.position.y = Math.abs(Math.sin(tt * 2.4)) * .18; },
    bow: (spr, tt) => { const k = Math.max(0, Math.sin(tt * .9)) ** 6; spr.material.rotation = -k * .12; spr.position.y = -k * .05; }
  };
  /* 8+9：真正的 3D 模型（2026-12-13 使用者：要會動、不要 2D），卡通著色＋黑色描邊，在路旁草地騎機車亂跑；玩家走近時停車、轉頭面向玩家 */
  const toonGrad = (() => { const d = new Uint8Array([90, 170, 255]), t = new THREE.DataTexture(d, 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const toon = (color, extra = {}) => new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: toonGrad }, extra));
  const inkMat = new THREE.MeshBasicMaterial({ color: "#1B1416", side: THREE.BackSide });
  function inked(geo, mat, w = .022) {   // 描邊：沿法線往外推一層、只畫背面的黑色外殼
    const m = new THREE.Mesh(geo, mat), og = geo.clone(), p = og.attributes.position, n = og.attributes.normal;
    for (let k = 0; k < p.count; k++) p.setXYZ(k, p.getX(k) + n.getX(k) * w, p.getY(k) + n.getY(k) * w, p.getZ(k) + n.getZ(k) * w);
    m.add(new THREE.Mesh(og, inkMat)); return m;
  }
  const at3 = (m, x, y, z, rx = 0, ry = 0, rz = 0) => { m.position.set(x, y, z); m.rotation.set(rx, ry, rz); return m; };
  const cap = (r, len) => new THREE.CapsuleGeometry(r, len, 6, 14);
  const ball = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 28, 20).scale(sx, sy, sz);
  function broModel() {
    const root = new THREE.Group(), bike = new THREE.Group(), rider = new THREE.Group(); root.add(bike); bike.add(rider);
    const purple = toon("#8B5CF6"), purpleD = toon("#6D3FD6"), black = toon("#232027"), grey = toon("#9AA0A8"), seatM = toon("#5A3A2E");
    const skin = toon("#F6CDA8"), white = toon("#FAFAFA"), blue = toon("#3F5F95"), flip = toon("#3B82F6"), gold = new THREE.MeshStandardMaterial({ color: "#F2C94C", metalness: .8, roughness: .25 });
    // 車身：後車殼（壓扁的球）、踏板、前擋板、龍頭
    bike.add(at3(inked(ball(.5, .85, .62, 1.25), purple), 0, .78, -.42));
    bike.add(at3(inked(new THREE.BoxGeometry(.5, .12, .95, 1, 1, 1), purpleD, .02), 0, .42, .2));
    bike.add(at3(inked(cap(.2, .55), purple), 0, .82, .62, -.35));
    bike.add(at3(inked(cap(.05, .5), grey, .015), 0, 1.25, .74, -.35));
    bike.add(at3(inked(cap(.035, .72), black, .012), 0, 1.5, .84, 0, 0, Math.PI / 2));
    bike.add(at3(new THREE.Mesh(ball(.1), new THREE.MeshBasicMaterial({ color: "#FFF6C8" })), 0, 1.18, .92));   // 大燈
    bike.add(at3(new THREE.Mesh(ball(.07), new THREE.MeshBasicMaterial({ color: "#FF3B4E" })), 0, .86, -.98));  // 尾燈
    bike.add(at3(inked(cap(.17, .55), seatM), 0, 1.12, -.36, Math.PI / 2));
    // 輪子：黑胎＋發光的青色輪框
    const wheels = [.68, -.66].map((z) => { const w = new THREE.Group(); w.position.set(0, .3, z);
      w.add(inked(new THREE.TorusGeometry(.24, .09, 12, 28).rotateY(Math.PI / 2), black, .015));
      w.add(new THREE.Mesh(new THREE.TorusGeometry(.17, .025, 8, 24).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#3BF0FF" })));
      w.add(new THREE.Mesh(new THREE.CylinderGeometry(.09, .09, .14, 12).rotateZ(Math.PI / 2), grey));
      for (let k = 0; k < 4; k++) w.add(at3(new THREE.Mesh(new THREE.BoxGeometry(.03, .3, .03), grey), 0, 0, 0, k * Math.PI / 4));
      bike.add(w); return w; });
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(.9, 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#3BF0FF", transparent: true, opacity: .45, depthWrite: false, blending: THREE.AdditiveBlending }));
    glow.position.y = .04; bike.add(glow);
    // 騎士：坐在座墊上，手握龍頭
    rider.position.set(0, 1.12, -.25);
    rider.add(at3(inked(cap(.27, .32), white), 0, .42, 0));                       // 白色背心
    [-1, 1].forEach((sg) => {
      rider.add(at3(inked(cap(.13, .22), blue), sg * .14, .04, .2, Math.PI / 2 - .2));   // 大腿（短褲）
      rider.add(at3(inked(cap(.085, .35), skin), sg * .15, -.3, .42, .15));              // 小腿
      rider.add(at3(inked(new THREE.BoxGeometry(.16, .05, .3), flip, .015), sg * .15, -.62, .5));   // 藍白拖
      const arm = new THREE.Group(); arm.position.set(sg * .3, .66, .02); arm.rotation.set(-1.05, 0, sg * -.28);
      arm.add(at3(inked(cap(.075, .5), skin), 0, -.3, 0)); arm.add(at3(inked(ball(.09), skin), 0, -.6, 0)); rider.add(arm);
    });
    const head = new THREE.Group(); head.position.set(0, 1.12, .02); rider.add(head);
    head.add(inked(ball(.46, 1.05, .95, 1), skin, .025));
    [-1, 1].forEach((sg) => { head.add(at3(inked(ball(.1, .6, 1, 1), skin, .015), sg * .47, -.02, 0));
      head.add(at3(new THREE.Mesh(new THREE.CircleGeometry(.08, 16), new THREE.MeshBasicMaterial({ color: "#F4A3A3", transparent: true, opacity: .6 })), sg * .26, -.16, .42, 0, sg * .45));
      head.add(at3(inked(new THREE.BoxGeometry(.22, .14, .05), new THREE.MeshStandardMaterial({ color: "#121216", metalness: .6, roughness: .15 }), .015), sg * .15, .04, .44, 0, sg * .25));   // 墨鏡
      head.add(at3(new THREE.Mesh(new THREE.BoxGeometry(.16, .035, .03), black), sg * .15, .17, .44, 0, 0, sg * -.3)); });   // 挑眉
    head.add(at3(new THREE.Mesh(new THREE.BoxGeometry(.1, .025, .03), black), 0, .07, .46));
    head.add(at3(new THREE.Mesh(new THREE.TorusGeometry(.06, .014, 6, 12, Math.PI), toon("#C0392B")), .05, -.2, .44, 0, 0, Math.PI + .2));   // 嘴角上揚
    head.add(at3(inked(new THREE.SphereGeometry(.49, 28, 14, 0, Math.PI * 2, 0, Math.PI * .45), black, .02), 0, .05, 0, -.15));   // 反戴棒球帽
    head.add(at3(inked(new THREE.CylinderGeometry(.3, .3, .04, 20, 1, false, 0, Math.PI).scale(1, 1, 1.3), black, .015), 0, .18, -.42, .2, Math.PI / 2, 0));
    rider.add(at3(new THREE.Mesh(new THREE.TorusGeometry(.2, .025, 8, 24), gold), 0, .78, .12, Math.PI / 2.3));   // 金項鍊
    root.traverse((m) => { if (m.isMesh) m.castShadow = false; });
    return { root, bike, rider, head, wheels, glow };
  }
  function makeBro(n, i) {
    const M = broModel(), g = new THREE.Group(); g.add(M.root); M.root.scale.setScalar(1.05);
    const shadow = blob(1.1); g.add(shadow);
    const tag = label(n.name, .34); tag.position.y = 2.75; g.add(tag); sc.add(g);
    const u0 = uOf(n.pos - .45), u1 = uOf(n.pos + .4), rr = rnd;
    const pick = () => { const { p, s } = frame(u0 + (u1 - u0) * rr()); return p.clone().addScaledVector(s, 4.5 + rr() * 6.5); };
    let goal = pick(), heading = 0, speed = 0, lean = 0, last = -1, spin = 0;
    { const st = frame(uOf(n.pos)); g.position.copy(st.p).addScaledVector(st.s, 6); heading = Math.atan2(st.t.x, st.t.z); }
    const tmp = new THREE.Vector3();
    return { g, s: frame(uOf(n.pos)).s, headY: 2.6, anim(tt) {
      const dt = last < 0 ? 0 : Math.min(.1, tt - last); last = tt;
      const stop = talkNear === i;
      let want;
      if (stop) { tmp.copy(cam.position).sub(g.position); want = Math.atan2(tmp.x, tmp.z); }   // 停車、車頭轉向玩家
      else { tmp.copy(goal).sub(g.position); tmp.y = 0; if (tmp.length() < 1.2) { goal = pick(); tmp.copy(goal).sub(g.position); } want = Math.atan2(tmp.x, tmp.z); }
      let d = Math.atan2(Math.sin(want - heading), Math.cos(want - heading));
      const turn = clamp(d, -dt * 2.2, dt * 2.2); heading += turn;
      speed += ((stop ? 0 : (Math.abs(d) > 1.2 ? 2.5 : 5.2)) - speed) * Math.min(1, dt * 2.5);
      g.position.x += Math.sin(heading) * speed * dt; g.position.z += Math.cos(heading) * speed * dt; g.position.y = H(g.position.x, g.position.z);
      M.root.rotation.y = heading;
      lean += ((dt > 0 ? -turn / dt * .12 * Math.min(1, speed / 4) : 0) - lean) * Math.min(1, dt * 5); M.bike.rotation.z = clamp(lean, -.35, .35);
      spin += speed * dt / .33; M.wheels.forEach((w) => { w.rotation.x = spin; });
      const idle = Math.abs(Math.sin(tt * 40)) * .012; M.bike.position.y = idle + (speed > .5 ? Math.abs(Math.sin(tt * 9)) * .02 : 0);
      M.head.rotation.x = stop ? 0 : Math.max(0, Math.sin(tt * 4)) * .1;   // 跟著音樂點頭
      M.head.rotation.y = stop ? 0 : Math.sin(tt * .7) * .25;
      M.glow.material.opacity = .35 + Math.sin(tt * 3) * .12;
    } };
  }
  const npcs = NPCS.map((n, i) => { if (n.model === "bro") return makeBro(n, i);
    const { p, s } = frame(uOf(n.pos)), g = new THREE.Group(); g.position.copy(p).addScaledVector(s, n.side || 3.8);
    const h = n.h || 2.3, spr = makeSprite("img/characters/npc/" + n.img + ".webp", h); const tag = label(n.name, .34); tag.position.y = h + .25;
    g.add(spr, tag, blob(n.blob || .7)); sc.add(g); const mv = MOVES[n.move || "wave"];
    return { g, s, headY: h + .25, anim: (tt) => mv(spr, tt, i) }; });
  const wrap = (c, text, maxW) => { const lines = [""]; for (const ch of text) { const l = lines[lines.length - 1]; if (c.measureText(l + ch).width > maxW && l) lines.push(ch); else lines[lines.length - 1] = l + ch; } return lines; };
  // 對話泡泡（2026-12-13 使用者：放在角色頭上、不擋畫面；3D 貼圖的字太糊，改用網頁文字，每格畫面對齊到角色頭頂）
  const bubEl = document.createElement("div"); bubEl.className = "g3-bubble"; bubEl.hidden = true; bubEl.setAttribute("aria-live", "polite");
  root.appendChild(bubEl);
  let sayIdx = -1; const headPos = new THREE.Vector3(), coarse = matchMedia("(hover: none) and (pointer: coarse)");
  function say(i, k = 0, more = false) {
    sayIdx = i; bubEl.hidden = i < 0;
    if (i >= 0) bubEl.innerHTML = '<b>' + NPCS[i].name + '</b>' + NPCS[i].lines[k] + (more ? '<small class="more">按 K 繼續 ▸</small>' : "");
  }
  function placeBubble() {   // 角色頭頂（名牌上方）投影到螢幕；在鏡頭後面時先藏起來
    if (sayIdx < 0) return;
    headPos.copy(npcs[sayIdx].g.position).setY(npcs[sayIdx].headY + .5).project(cam);
    if (headPos.z > 1) { bubEl.style.visibility = "hidden"; return; }
    const W = innerWidth, Hh = innerHeight, half = bubEl.offsetWidth / 2 || 150;
    const x = Math.min(W - half - 10, Math.max(half + 10, (headPos.x + 1) / 2 * W)), y = Math.max(bubEl.offsetHeight + (talkHint.classList.contains("on") && coarse.matches ? 160 : 112), (1 - headPos.y) / 2 * Hh);   // 不蓋到上方狀態列
    bubEl.style.visibility = ""; bubEl.style.left = x + "px"; bubEl.style.top = y + "px";
  }
  // 看板材質用 2 倍解析度（1536×672）畫，並開非等向過濾，斜看時字才不糊；網頁字型載入後重畫一次
  const RES = 2, ANISO = renderer.capabilities.getMaxAnisotropy(), boards = [];
  BOARDS.forEach((B, i) => { const { p, t, s } = frame(uOf(i + .5)), g = new THREE.Group(); g.position.copy(p).addScaledVector(s, -5.4);
    const bt = canvasTex(768 * RES, 336 * RES, (c, W2, H2) => { c.setTransform(RES, 0, 0, RES, 0, 0); const w = W2 / RES, h = H2 / RES;
      c.fillStyle = "#F4EFE2"; c.fillRect(0, 0, w, h); c.fillStyle = "#2E9C8E"; c.fillRect(0, 0, w, 64); c.fillStyle = "#FFFFFF"; c.font = "700 36px " + FONT; c.textBaseline = "middle"; c.fillText("小知識", 28, 34);
      c.font = "500 26px " + FONT; c.textAlign = "right"; c.fillText("知識庫 " + B.code, w - 28, 34); c.textAlign = "left";
      c.fillStyle = "#1E2B30"; c.font = "700 56px " + FONT; c.fillText(B.t, 28, 122);
      c.fillStyle = "#3A4A50"; c.font = "500 44px " + FONT; wrap(c, B.s, w - 56).slice(0, 2).forEach((ln, k) => c.fillText(ln, 28, 204 + k * 60)); });
    bt.anisotropy = ANISO;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.4), new THREE.MeshBasicMaterial({ map: bt, side: THREE.DoubleSide, toneMapped: false })); face.position.y = 2.2;
    g.add(face, box(.1, 1.6, .1, std("#6A5A44"), -1.3, .8, -.02), box(.1, 1.6, .1, std("#6A5A44"), 1.3, .8, -.02)); g.lookAt(p.clone().addScaledVector(t, -6)); sc.add(g);
    boards.push({ g, bt, base: g.position.clone(), q0: g.quaternion.clone(), side: s.clone(), pos: i + .5 }); });
  if (document.fonts) document.fonts.ready.then(() => boards.forEach(({ bt }) => { const u = bt.userData; u.draw(u.c.getContext("2d"), u.c.width, u.c.height); bt.needsUpdate = true; }));
  const faceCam = new THREE.Object3D(), qCam = new THREE.Quaternion();

  /* 旅程小遊戲：路中央的金幣（要跳才吃得到）、成長幣（越早吃越大）、地上的消費陷阱（要跳過） */
  const growMat = new THREE.MeshStandardMaterial({ color: "#5BE3B0", emissive: "#1E8F68", emissiveIntensity: .7, metalness: .3, roughness: .35 });
  const coinMat = new THREE.MeshStandardMaterial({ color: "#F5C842", emissive: "#8A6410", emissiveIntensity: .8, metalness: .4, roughness: .3 });   // 比站牌金幣亮，遠處也看得到
  const trapMat = std("#E0524F"), trapStripe = std("#2A1416");
  /* 金幣（2026-12-13 使用者：原本的扁圓柱太粗糙）：有凸邊、凹面的硬幣外型（車床旋轉體），兩面印圖案，外圍柔光，地上有影子 */
  const COIN_R = .42, FACE_R = .31;
  const coinBodyGeo = new THREE.LatheGeometry([[0, .045], [FACE_R, .045], [FACE_R + .025, .072], [COIN_R - .01, .075], [COIN_R, .06], [COIN_R, -.06], [COIN_R - .01, -.075], [FACE_R + .025, -.072], [FACE_R, -.045], [0, -.045]].map(([x, y]) => new THREE.Vector2(x, y)), 48);
  const coinFaceGeo = new THREE.CircleGeometry(FACE_R, 48);
  function coinFaceTex(kind) {
    return canvasTex(256, 256, (g, w, h) => {
      const c = w / 2, gr = g.createRadialGradient(c * .8, c * .7, 10, c, c, c);
      if (kind === "grow") { gr.addColorStop(0, "#C9FFE9"); gr.addColorStop(.55, "#5BE3B0"); gr.addColorStop(1, "#1E8F68"); }
      else { gr.addColorStop(0, "#FFF4C2"); gr.addColorStop(.55, "#F5C842"); gr.addColorStop(1, "#B9861A"); }
      g.fillStyle = gr; g.beginPath(); g.arc(c, c, c, 0, Math.PI * 2); g.fill();
      g.lineWidth = 8; g.strokeStyle = kind === "grow" ? "rgba(14,80,58,.55)" : "rgba(122,84,10,.55)"; g.beginPath(); g.arc(c, c, c - 18, 0, Math.PI * 2); g.stroke();
      const ink = kind === "grow" ? "#0E5A40" : "#7A540A", hi = "rgba(255,255,255,.75)";
      const draw = (dx, dy, col) => {
        g.save(); g.translate(dx, dy); g.fillStyle = col; g.strokeStyle = col;
        if (kind === "grow") {   // 成長幣：向上的箭頭＋兩片葉子（複利長大）
          g.beginPath(); g.moveTo(c, 58); g.lineTo(c + 44, 112); g.lineTo(c + 16, 112); g.lineTo(c + 16, 190); g.lineTo(c - 16, 190); g.lineTo(c - 16, 112); g.lineTo(c - 44, 112); g.closePath(); g.fill();
        } else {                // 金幣：「$」字
          g.font = "900 150px " + FONT; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("$", c, c + 8);
        }
        g.restore();
      };
      draw(-3, -3, hi); draw(3, 3, "rgba(0,0,0,.25)"); draw(0, 0, ink);   // 浮雕：左上亮邊、右下陰影
    });
  }
  const coinMats = {
    coin: { body: new THREE.MeshStandardMaterial({ color: "#F5C842", emissive: "#8A6410", emissiveIntensity: .55, metalness: .55, roughness: .3 }), face: null },
    grow: { body: new THREE.MeshStandardMaterial({ color: "#5BE3B0", emissive: "#1E8F68", emissiveIntensity: .6, metalness: .45, roughness: .32 }), face: null }
  };
  ["coin", "grow"].forEach((k) => { const t = coinFaceTex(k); t.anisotropy = ANISO; coinMats[k].face = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: "#FFFFFF", emissiveIntensity: .35, metalness: .3, roughness: .4 }); });
  function makeCoin(kind) {
    const M = coinMats[kind === "grow" ? "grow" : "coin"], g = new THREE.Group();
    g.add(new THREE.Mesh(coinBodyGeo, M.body));
    const f1 = new THREE.Mesh(coinFaceGeo, M.face); f1.rotation.x = -Math.PI / 2; f1.position.y = .047;
    const f2 = new THREE.Mesh(coinFaceGeo, M.face); f2.rotation.set(Math.PI / 2, 0, Math.PI); f2.position.y = -.047;   // 背面再轉 180 度，圖案才不會上下顛倒
    g.add(f1, f2); return g;
  }
  const haloTex = (col) => canvasTex(128, 128, (g, w) => { const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = gr; g.fillRect(0, 0, w, w); });
  const haloGold = new THREE.SpriteMaterial({ map: haloTex("rgba(255,214,90,.55)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const haloGrow = new THREE.SpriteMaterial({ map: haloTex("rgba(91,227,176,.6)"), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const coinShadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, opacity: .55, depthWrite: false });
  const TRAP_NAMES = ["衝動購物", "卡債循環利息"], items = [];
  function addItem(kind, pos, name = "") {
    const { p, t } = frame(uOf(pos)), g = new THREE.Group();
    if (kind === "trap") {   // 一張躺在路上的紅色卡片＋名牌
      const card = new THREE.Group(); card.add(box(1.1, .1, .7, trapMat, 0, .25), box(1.1, .03, .14, trapStripe, 0, .31, -.18)); card.rotation.y = .3; g.add(card);
      const lb = label(name, .32); lb.position.y = .55; g.add(lb);
      g.position.copy(p);
    } else {
      const spin = new THREE.Group(), coin = makeCoin(kind); coin.rotation.x = Math.PI / 2; coin.scale.setScalar(kind === "grow" ? 1.05 : .9); spin.add(coin); g.add(spin); g.userData.spin = spin;
      const halo = new THREE.Sprite(kind === "grow" ? haloGrow : haloGold); halo.scale.setScalar(kind === "grow" ? 1.9 : 1.5); halo.renderOrder = 2; g.add(halo);
      const sh = blob(.45); sh.position.y = -2.72; sh.material = coinShadowMat; g.add(sh);   // 地上的影子：看得出金幣浮在空中、要跳起來吃
      g.position.copy(p).setY(2.75);
    }
    g.lookAt(g.position.clone().add(t)); sc.add(g); items.push({ kind, pos, g, name, done: false });
  }
  [-.22, -.17, -.12].forEach((q) => addItem("coin", q));   // 起點前的練習金幣：放在起始說明卡捲走之後看得到的路段
  for (let i = 0; i < N - 1; i++) {
    [.2, .25, .3].forEach((q) => addItem("coin", i + q));
    addItem("trap", i + .52, TRAP_NAMES[i % TRAP_NAMES.length]);
    addItem("grow", i + .74);
  }
  function resetItems() { items.forEach((it) => { it.done = false; it.g.visible = true; it.g.scale.setScalar(1); }); }
  const pops = [];   // 吃到或踩到時跳出的字
  function pop(text, color, at2) {
    const t = canvasTex(640, 110, (g, w, h) => { g.font = "800 64px " + FONT; g.textAlign = "center"; g.textBaseline = "middle"; g.lineJoin = "round";
      g.lineWidth = 12; g.strokeStyle = "rgba(7,11,13,.85)"; g.strokeText(text, w / 2, h / 2); g.fillStyle = color; g.fillText(text, w / 2, h / 2); });
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: false }));
    s.center.set(.5, 0); s.scale.set(.55 * 640 / 110, .55, 1); s.position.copy(at2); s.renderOrder = 20; sc.add(s); pops.push({ s, life: 1 });
  }
  let jumpY = 0, jumpV = 0;
  function jump() { if (jumpY === 0 && jumpV === 0) jumpV = 7; }   // 跳高約 1 公尺、滯空約 0.6 秒
  function checkItems(prev, now2, heroPos) {
    for (const it of items) {
      if (it.done) continue;
      const crossed = (prev < it.pos && now2 >= it.pos) || (prev > it.pos && now2 <= it.pos);
      if (!crossed && !(it.kind !== "trap" && jumpY > .4 && Math.abs(now2 - it.pos) < .035)) continue;   // 金幣寬容一點：跳起時在金幣附近也算吃到
      const at2 = heroPos.clone().setY(3.2);
      if (it.kind === "trap") {
        it.done = true;
        // 只要在空中（剛起跳也算）就閃過，比原本要跳到 0.3 公尺寬容
        if (jumpY > .05 || jumpV > 0) { GAME.dodge++; pop("閃過" + it.name, "#7FE0CF", at2); it.g.scale.setScalar(.6); }
        else { GAME.hit++; GAME.score += TRAP_PTS; SND.fx("trap"); pop(TRAP_PTS + " " + it.name, "#F2A65A", at2); it.g.visible = false; }
      } else if (jumpY > .4) {
        it.done = true; it.g.visible = false;
        const v = it.kind === "grow" ? growPts(ageAtPos(it.pos)) : COIN_PTS;
        GAME.score += v; GAME[it.kind]++; SND.fx("coin"); pop("+" + v + (it.kind === "grow" ? " 複利成長" : ""), it.kind === "grow" ? "#7FE0CF" : "#F5D76E", at2);
      } else continue;
      updateScore();
    }
  }

  /* 每格畫面 */
  let disp = target, dwell = 0, last = performance.now(), running = false, rafId = 0, stepPh = 0, frameOn = 0, lastStep = 0;
  const camPos = new THREE.Vector3(), look = new THREE.Vector3(), curLook = new THREE.Vector3(); let first = true;
  const STEPS_PER_STOP = 26;
  function tick(now) {
    if (!running) return;
    const dt = Math.min(.05, (now - last) / 1000); last = now; const tt = now / 1000;
    const prev = disp;
    disp = reduce ? target : disp + (target - disp) * Math.min(1, dt * 4);
    if (Math.abs(target - disp) < 1e-4) disp = target;
    const moved = Math.abs(disp - prev), walking = !reduce && moved / Math.max(dt, 1e-3) > .02;
    dwell += ((at >= 0 ? 1 : 0) - dwell) * (reduce ? 1 : Math.min(1, dt * 3));
    setSky(disp); starMat.opacity = night; starPts.position.copy(cam.position);
    sky.position.copy(cam.position);
    const { p, t, s } = frame(uOf(disp));
    hero.position.copy(p);
    // 跳躍（空白鍵／點畫面）與撿金幣
    if (jumpV !== 0 || jumpY > 0) { jumpV -= 24 * dt; jumpY = Math.max(0, jumpY + jumpV * dt); if (jumpY === 0) jumpV = 0; }
    checkItems(prev, disp, p);
    items.forEach((it, j) => { if (it.kind !== "trap" && it.g.visible && !reduce) { it.g.userData.spin.rotation.y += dt * 3; it.g.position.y = 2.75 + Math.sin(tt * 2.4 + j) * .08; } });
    for (let j = pops.length - 1; j >= 0; j--) { const q = pops[j]; q.life -= dt / 1.1; q.s.position.y += dt * 1.2; q.s.material.opacity = Math.min(1, q.life * 2);
      if (q.life <= 0) { sc.remove(q.s); q.s.material.map.dispose(); q.s.material.dispose(); pops.splice(j, 1); } }
    if (heroSprite) {   // 步伐跟著走過的距離，捲快走快、捲慢走慢
      stepPh += walking ? moved * STEPS_PER_STOP : 0;
      const step = Math.floor(stepPh), ph = stepPh - step, sw = Math.sin(ph * Math.PI);
      const f = walking ? step % 2 : 0;
      if (f !== frameOn) { frameOn = f; heroSprite.material.map = f ? walkB : walkA; heroSprite.material.needsUpdate = true; }
      fit(heroSprite);
      const k = walking ? 1 : 0, rot = (step % 2 ? 1 : -1) * sw * .07 * k;
      heroSprite.material.rotation += (rot - heroSprite.material.rotation) * Math.min(1, dt * 12);
      heroSprite.position.y = sw * .16 * k + jumpY;
      const squash = 1 - (1 - sw) * .05 * k; heroSprite.scale.y *= squash; heroSprite.scale.x /= Math.sqrt(squash);
      heroShadow.scale.setScalar((1 - sw * .12 * k) / (1 + jumpY * .6));
      if (walking && step !== lastStep) puff(p, s, step % 2 ? 1 : -1);
      lastStep = step;
    }
    dust.forEach((d) => { if (d.userData.life <= 0) { d.material.opacity = 0; return; } d.userData.life -= dt / .7; const l = Math.max(0, d.userData.life); d.material.opacity = l * .55; d.scale.setScalar(.3 + (1 - l) * .7); d.position.y += dt * .35; });
    // 累積存款光球：大小依金額（平方根），負數時變小變橘
    const w = wealthAt(ageAtPos(disp)), r = clamp(.25 + Math.sqrt(Math.max(0, w) / 1e6) * .35, .18, 1.1);
    orb.material.color.set(w < 0 ? "#F2A65A" : "#FFFFFF"); orb.scale.setScalar(r * 2);
    orb.position.copy(p).addScaledVector(s, 1.5).setY(1.7 + (reduce ? 0 : Math.sin(tt * 2) * .12));
    orbLabel.position.copy(orb.position).setY(Math.max(.15, orb.position.y - r - .5));   // 名牌放光球下方，不擋路中央的金幣 orbLabel.material.opacity = 1 - dwell;
    const nt = "累積存款 " + fmtW(w); if (nt !== orbText) { orbText = nt; orbLabel.userData.redraw(); }
    // 鏡頭：走路時在背後跟拍；到站時退後拉高，看向角色與路旁物件的中間
    camPos.copy(p).addScaledVector(t, -(6.5 + 2.5 * dwell)).addScaledVector(s, -1.6 * dwell).addScaledVector(UP, 3.3 + 1.6 * dwell);
    look.copy(p).addScaledVector(t, 4.5 - 4.5 * dwell).addScaledVector(s, (narrow() ? -1.2 : -3.2) * dwell).addScaledVector(UP, 1.2 + 2.6 * dwell * Math.exp(-Math.pow(disp - 6, 2) * 8));   // 買房站抬頭看遠景地標
    // 環顧：拖曳（或 ← →）讓鏡頭繞著角色轉，可轉滿 360 度；放開後開始走路時慢慢轉回背後視角
    if (LOOK.dir) LOOK.yaw += LOOK.dir * dt * 1.8; else if (walking && !(drag && drag.mode === "look")) LOOK.yaw *= Math.max(0, 1 - dt * 2.5);
    LOOK.yaw = Math.atan2(Math.sin(LOOK.yaw), Math.cos(LOOK.yaw));   // 保持在 ±180 度，轉回時走最短方向
    if (Math.abs(LOOK.yaw) > 1e-3) { const pivot = p.clone().addScaledVector(UP, 1.2);
      camPos.sub(pivot).applyAxisAngle(UP, LOOK.yaw).add(pivot); look.sub(pivot).applyAxisAngle(UP, LOOK.yaw).add(pivot); }
    if (first || reduce) { cam.position.copy(camPos); curLook.copy(look); first = false; }
    else { cam.position.lerp(camPos, Math.min(1, dt * 6)); curLook.lerp(look, Math.min(1, dt * 6)); }
    cam.lookAt(curLook);
    const W = innerWidth, Hh = innerHeight;
    if (narrow()) cam.setViewOffset(W, Hh, 0, Hh * .24 * dwell, W, Hh); else cam.setViewOffset(W, Hh, Math.min(220, W * .16) * dwell, 0, W, Hh);
    // 站牌圖示浮動
    stops.forEach((st, i) => { st.icon.position.y = 2.3 + (reduce ? 0 : Math.sin(tt * 1.6 + i) * .12); });
    // 交通與捷運
    vehicles.forEach((v) => { if (!reduce) v.u = (v.u + v.v * v.dir * dt + 1) % 1; const a = along(v.u, HWY + v.lane); const y = .02;
      v.m.position.set(a.p.x, y, a.p.z); v.m.rotation.set(0, Math.atan2(a.t.x * v.dir, a.t.z * v.dir), 0); });
    if (!reduce) trainU = (trainU + dt * 18 / CLEN) % 1.6;
    train.forEach((c, j) => { const u = (reduce ? .35 : trainU) - j * 4.7 / CLEN; c.visible = u > 0 && u < 1; if (!c.visible) return; const a = along(u, MRT); c.position.set(a.p.x, deckY, a.p.z); c.rotation.set(0, Math.atan2(a.t.x, a.t.z), 0); });
    if (!reduce) tower.rotation.y += dt * .03;
    // 小知識看板：小人接近時（看板在前方約 4 公尺處）放大、往路邊靠、轉向鏡頭；走到旁邊前就縮回，不擋路
    boards.forEach((b) => { const d = Math.abs(disp - (b.pos - .2)), k0 = clamp((.34 - d) / .26, 0, 1), k = k0 * k0 * (3 - 2 * k0);
      b.g.position.copy(b.base).addScaledVector(b.side, 1.9 * k).addScaledVector(UP, .3 * k);
      b.g.scale.setScalar(1 + (narrow() ? .3 : .55) * k);
      if (k > 0) { faceCam.position.copy(b.g.position); faceCam.lookAt(cam.position.x, b.g.position.y, cam.position.z); qCam.copy(faceCam.quaternion); b.g.quaternion.copy(b.q0).slerp(qCam, k); }
      else b.g.quaternion.copy(b.q0); });
    // 路邊角色揮手
    if (!reduce) npcs.forEach((n) => { if (Math.abs(disp - NPCS[npcs.indexOf(n)].pos) < 2.5) n.anim(tt); });   // 只動附近的角色
    // 市場風暴附近才動：雨、雲、跑馬燈、戰機、坦克
    const near7 = Math.abs(disp - 7) < .9;
    rain.visible = clouds.visible = near7;
    jets.forEach((j) => { j.visible = near7; }); tanks.forEach((k) => { k.visible = near7 || Math.abs(disp - 7) < 2.5; });
    if (near7) {
      if (!reduce) { const a = rain.geometry.attributes.position; for (let j = 0; j < a.count; j++) { let y = a.getY(j) - dt * 9; if (y < 0) y += 10; a.setY(j, y); } a.needsUpdate = true; clouds.rotation.y += dt * .03;
        tickX += dt * 160; const tc = tickTex.userData; tc.draw(tc.c.getContext("2d"), tc.c.width, tc.c.height); tickTex.needsUpdate = true; }
      const cyc = reduce ? .4 : (tt % 7) / 7;   // 戰機三機編隊每 7 秒從右上飛到左上
      jets.forEach((j, q) => { const off = [0, -1, 1][q], from = P7.p.clone().addScaledVector(P7.side, 50).addScaledVector(P7.t, 16 + off * 3).setY(4.8 + Math.abs(off) * .6),
        to = P7.p.clone().addScaledVector(P7.side, -70).addScaledVector(P7.t, 10 + off * 3).setY(6 + Math.abs(off) * .6);
        j.position.copy(from).lerp(to, clamp(cyc - Math.abs(off) * .03, 0, 1)); j.lookAt(to); });
    }
    tanks.forEach((k, q) => { const cyc2 = reduce ? .5 : ((tt * .035 + q * .45) % 1), base = P7.p.clone().addScaledVector(P7.side, -13 - q * 5).addScaledVector(P7.t, 2 + cyc2 * 34);
      k.position.set(base.x, H(base.x, base.z), base.z); k.lookAt(base.clone().addScaledVector(P7.t, 5).setY(k.position.y)); });
    placeBubble();
    renderer.render(sc, cam);
    rafId = requestAnimationFrame(tick);
  }
  function pause() { running = false; cancelAnimationFrame(rafId); }
  function resume() { if (running || document.visibilityState !== "visible") return; running = true; last = performance.now(); rafId = requestAnimationFrame(tick); }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") pause(); else if (isOpen) resume(); });
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); pause(); root.classList.add("no-gl"); });
  function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = narrow() ? 62 : 52; cam.updateProjectionMatrix(); }
  setChar();
  return { refresh, setChar, resize, jump, resetItems, pause, resume, say };
}
}

if (window.AAL_GAME) main();
else console.warn("[journey-3d] 找不到 window.AAL_GAME，人生旅程疊層未啟用，沿用原本的旅程。");

/* ---------- 寄信視窗（結算站「將我的結果寄給我」）：表單與寄送沿用 app.js（document 上的 submit 監聽） ---------- */
let mailBox = null, mailFrom = null;
function openMail(from) {
  if (!mailBox) {
    mailBox = document.createElement("div");
    mailBox.className = "g3-modal"; mailBox.id = "g3Mail"; mailBox.hidden = true;
    mailBox.setAttribute("role", "dialog"); mailBox.setAttribute("aria-modal", "true"); mailBox.setAttribute("aria-labelledby", "g3MailTitle");
    mailBox.innerHTML = '<div class="g3-modal-box"><h2 id="g3MailTitle">將我的結果寄給我</h2>' +
      '<p class="note" style="margin:4px 0 12px">內容包含各站的選擇、每月可存、預備金、目標達成率與建議配置。寄出後伺服器不保存你的信箱與內容。</p>' +
      window.AAL_GAME.mailForm("g3") + '<div class="acts"><button type="button" class="btn" data-mail-close>關閉</button></div></div>';
    mailBox.addEventListener("click", (e) => { if (e.target === mailBox || e.target.closest("[data-mail-close]")) closeMail(); });
    mailBox.addEventListener("keydown", (e) => { if (e.key === "Escape") { e.stopPropagation(); closeMail(); } });
    document.getElementById("j3d").appendChild(mailBox);
  }
  mailFrom = from || null; mailBox.hidden = false;
  const inp = mailBox.querySelector('input[type="email"]'); if (inp) inp.focus();
}
function closeMail() { if (!mailBox) return; mailBox.hidden = true; if (mailFrom && mailFrom.isConnected) mailFrom.focus(); }
