/* 人生旅程 3D 全螢幕疊層（2026-12-13 由 web/prototypes/journey-3d.js 整合進正式頁；2026-12-17 場景換成政大達賢圖書館）
   - 場景在 js/daxian-scene.js（第一次開啟時才動態載入）：玩家在館內自由走動，走到站點光圈就出題（D-2026-12-16-01、整合方案草稿 v0.1）。
   - 站點依序觸發：前面各站答完、到過前一站，下一站才算到站；到過的站可以走回去改答案。
   - 資料全部走 window.AAL_GAME（app.js 提供）：答案直接寫進正式頁的資料，旅程只負責呈現與操作。
   - 題目、得分、聲音、寄信都在這個檔；場景只回報位置、目前在哪一站、旁邊是哪位角色。
   - 沒有 WebGL：只留題目面板，用「上一站／下一站」按鈕照樣可以玩完。 */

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
// 路邊角色：真人 Q 版大頭小人（D-2026-12-13-07；圖由使用者以 Gemini 產生，提示詞見 03_參考資料/路邊真人角色Q版_Gemini提示詞_v0.1.md）
// 靠近按 K 對話（2026-12-13 使用者指定台詞，畫面不標出處；出處依使用者說明：謝孟恭《灰階思考》、游庭澔本人 YouTube 頻道、Trump 競選口號）
// 2026-12-16 使用者：NPC 太多、拿掉沒有原音的（看報紙的阿公、8+9、外送小哥、算命仙、理專），留 9 位。
// spot＝在圖書館裡的站位（daxian-scene.js 換算座標）：out＝草坡步道旁（z）、at＝指定座標、lv＝第幾樓走道（side −1 西端、1 東端）
const NPCS = [
  { name: "謝孟恭", img: "xie-menggong", spot: { out: 40, side: -1 }, lines: ["爆掉的往往不是韭菜，而是那個報酬破 1000% 的天才；槓桿開太大，績效再神照樣被抬出場。"] },
  // 實況主（2026-12-14 使用者要求；圖由使用者以 Gemini 產生，提示詞見 03_參考資料/實況主角色Q版_Gemini提示詞_v0.1.md）
  // 台詞用粉絲常留的梗（Claude 依 PTT 留言與新聞擬、使用者確認；超負荷第 1 句、國動第 1 句為使用者指定），不是本人原話
  { name: "超負荷", img: "chaofuhe", voice: "audio/chaofuhe.mp3", spot: { at: [6.2, "Y2", 12.9] }, lines: ["颱背↗️ 泰北↘️ 太伯↗️ 我的家，台北順起來，台北順起來，美感就會自然來。", "我跟 Faker 單挑雷茲 9：1，但跟市場對做，是市場 9 我 1。"] },
  // 虛構路人（2026-12-13 使用者：NPC 再多一點，台詞由 Claude 寫）：插圖以 Hugging Face Z-Image-Turbo 產生，按 K 依序說下一句
  { name: "菜籃族阿姨", img: "auntie", move: "wave", spot: { at: [-4, "Y2", -2.2] }, lines: ["隔壁說她那支股票賺翻了！……她賠掉的那三支都沒講啦。", "買菜一把蔥都會比價，買基金怎麼不先看手續費？"] },
  { name: "國動", img: "guodong", voice: "audio/guodong.mp3", spot: { lv: 3, side: -1 }, lines: ["可愛是裝的，但對弟弟的思念卻裝不出來。", "帳面虧損很大程度是一種感覺，越在意越想亂賣。先轉念，再回頭看你的配置。"] },
  { name: "游庭澔", img: "you-tinghao", voice: "audio/you-tinghao.mp3", spot: { lv: 5, side: -1 }, lines: ["AI 泡沫總不可能被一根老二戳破吧。"] },
  { name: "統神", img: "tongshen", voice: "audio/tongshen.mp3", spot: { lv: 5, side: 1 }, lines: ["大盤一跌就認賠殺出？是你？", "聊天室刷 777 靠運氣，帳戶要到 7 位數，靠的是每個月定期定額。"] },
  { name: "Trump", img: "trump", voice: "audio/trump.mp3", spot: { lv: 6, side: -1 }, lines: ["Make America Great Again"] },
  { name: "羅傑", img: "roger", voice: "audio/roger.mp3", spot: { lv: 7, side: -1 }, lines: ["借錢 all in 還說穩賺？你是 2486 喔？", "異變魔術師把分數變不見，槓桿把你的本金變不見。"] },
  { name: "跳舞的阿嬤", img: "granny", move: "dance", spot: { lv: 7, side: 1 }, lines: ["退休不是錢越多越好，是要夠用到最後一天。", "錢要顧，膝蓋也要顧！醫療費是退休後很大的一筆開銷喔。"] }
];

function main() {
const AAL = window.AAL_GAME;
const root = document.getElementById("j3d");
if (!root) { console.warn("[journey-3d] 找不到 #j3d，沿用原本的旅程。"); return; }

/* ---------- 狀態：全部來自 AAL_GAME 的快照 G；每次寫入後用回傳值更新 ---------- */
let G = AAL.get();
let isOpen = false, opener = null, sceneStarted = false, scene = null;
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

/* ---------- 位置與到站：3D 場景每格回報（onFrame）；沒有 WebGL 時用「上一站／下一站」按鈕 ---------- */
const dev = new URLSearchParams(location.search).has("dev");   // ?dev=1：數字鍵跳站、O 俯瞰、C 剖面（整合方案 #7）
let target = 0, at = 0, blocked = -1, sceneNear = -1, started = false, shownAt = -2, shownKey = "";
// 玩家在某站明確按下「確定」或「先用範例」後，收起該站題目視窗、繼續遊戲（2026-12-14 使用者要求）；離開該站後再回來會重新顯示，可以改答案
let panelDone = -1;
function onFrame(pos, cur, near, blk) {
  const changed = cur !== at || near !== sceneNear || blk !== blocked || Math.abs(pos - target) > .004;
  target = pos; at = cur; blocked = blk; sceneNear = near;
  if (changed) updateUI();
}
function showStart(on) { started = !on; root.classList.toggle("started", started); updateUI(); }
const noGL = () => root.classList.contains("no-gl");
$("nav").addEventListener("click", (e) => {   // 沒有 WebGL：依序切換站點（不能跳過還沒答的站）
  const b = e.target.closest("[data-nav]"); if (!b || b.disabled || scene) return;
  const next = clamp((at < 0 ? 0 : at) + +b.dataset.nav, 0, gateIdx());
  if (next === at) return;
  // 換站時一律重置上一站的狀態（確定後收起、沒按確定的選擇），新站卡片直接全亮、不跑淡入淡出（2026-12-21）
  at = next; target = at; panelDone = -1; pend = null; shownKey = null;
  const p = $("panel"); p.style.transition = "none"; updateUI(); void p.offsetWidth; p.style.transition = "";
});

/* ---------- 路邊角色對話：走到角色旁邊時提示，電腦按 K、手機點按鈕打開對話框 ---------- */
const TALK_R = .16;   // 離角色多近（道路位置，1＝一段路）可以對話
const talkHint = document.createElement("div"), talkBox = document.createElement("div");
talkHint.className = "g3-talkhint"; talkHint.setAttribute("aria-live", "polite");
talkBox.className = "g3-talk"; talkBox.setAttribute("role", "dialog"); talkBox.setAttribute("aria-label", "角色對話"); talkBox.hidden = true;
root.append(talkHint, talkBox);
let talkNear = -1, talkOpen = -1, talkLine = 0;
function updateTalk() {   // 旁邊是哪位角色由場景判斷（2.3 m 內、同一層樓）
  const near = started ? sceneNear : -1;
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

const CONT_HTML = $("cont").innerHTML, CONT_NOGL = "答完按上方「下一站」繼續";
function updateUI() {
  const here = started ? at : -1;   // 起始卡還開著時不出題
  if (panelDone >= 0 && here !== panelDone) panelDone = -1;
  if (pend && pend.at !== here) pend = null;   // 離開這一站：沒按確定的選擇作廢
  const c = calc(), hud = $("hud"), s = Math.max(0, Math.min(N - 1, here >= 0 ? here : Math.ceil(target - 1e-3)));
  const age = here >= 0 ? ageAt(here) : ageAtPos(target);
  hud.classList.toggle("hide", !started);
  $("hudStop").innerHTML = (here >= 0 ? STOPS[s].t : "往「" + STOPS[s].t + "」") + "<small>" + (s + 1) + "／" + N + "</small>";
  $("hudFcf").textContent = fmt(c.fcf); $("hudFcf").classList.toggle("neg", c.fcf < 0);
  $("hudAge").textContent = age + " 歲";
  const w = wealthAt(age); $("hudWealth").textContent = fmtW(w); $("hudWealth").classList.toggle("neg", w < 0);
  $("hudBar").style.width = (clamp((target + 1) / N, 0, 1) * 100) + "%";
  const key = stateKey() + (here === N - 1 ? "/" + GAME.score + GAME.dodge + GAME.hit : "");
  if (here !== shownAt || key !== shownKey) { renderPanel(here); shownAt = here; shownKey = key; }
  // 下方提示：答完這站→往下一站；走到還不能觸發的站→說明要先回答哪一站
  const cont = $("cont"), g = gateIdx();
  const msg = started && blocked >= 0 ? (g < blocked ? "先回答「" + STOPS[g].t + "」的問題，才能前往這一站" : "請依序前往各站，先到「" + STOPS[Math.max(0, blocked - 1)].t + "」") : "";
  if (msg) { if (cont.textContent !== msg) cont.textContent = msg; cont.style.opacity = "1"; }
  else { const ch = noGL() ? CONT_NOGL : CONT_HTML; if (cont.innerHTML !== ch) cont.innerHTML = ch; cont.style.opacity = here >= 0 && here < N - 1 && answered(here) ? "1" : "0"; }
  if (noGL()) { const nb = $("nav").querySelectorAll("[data-nav]"); nb[0].disabled = here <= 0; nb[1].disabled = here < 0 || here >= Math.min(gateIdx(), N - 1); }
  // 經過小知識看板的路段時，畫面下方顯示看板主題
  const b = Math.round(target - .5), tip = $("tip");
  if (started && here < 0 && b >= 0 && b < BOARDS.length && Math.abs(target - (b + .5)) < .28) { const B = BOARDS[b]; tip.innerHTML = "<b>小知識｜" + B.t + "</b>　" + B.c + '<span class="src">（知識庫 ' + B.code + "）</span>"; tip.classList.add("on"); }
  else tip.classList.remove("on");
  updateTalk();
}

// 選項先「選」、按「確定」才算作答（2026-12-17 使用者要求）；pend＝這一站還沒按確定的選擇
let pend = null;
const pendOf = (k) => pend && pend.at === at && pend.k === k ? pend.v : null;
function optBtn(k, v, label) { const pv = pendOf(k), on = pv !== null ? pv === v : isAns(k) && val(k) === v; return '<button type="button" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + on + '">' + label + "</button>"; }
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
  if (q) h += '<button type="button" class="btn main" data-act="ok"' + (q.type === "choice" && !answered(i) && pendOf(q.key) === null ? " disabled" : "") + ">確定</button>";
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
    "成長幣越早拿越大：同一筆錢越早投入，複利的時間越長。得分只是小遊戲，不影響上面的試算。</p>" +
    // 場景參考資料出處（D-2026-12-16-01：照片只當建模參考，畫面全部程式繪製；整合方案 #8）
    '<p class="note" style="margin:10px 0 0">場景參考資料：國立政治大學圖書館達賢圖書館「建築紀錄」「樓層配置」、官方 360 環景導覽；政大圖書館「我看達賢圖書館」攝影比賽得獎作品；' +
    "TVBS 食尚玩家〈台版星空圖書館〉遊記；輕旅行〈政大達賢圖書館〉（規小孫，2020-08）；作者實地拍攝照片。照片只當建模參考，畫面為程式繪製，尺寸為目測推估。</p>";
}

function answer(pairs, done) {
  // 沒有 WebGL 時不收起題目卡（2D 卡片模式要靠它和「下一站」繼續）
  if (done && at >= 0 && !noGL()) { panelDone = at; shownKey = null; const a = document.activeElement; if (a && $("panel").contains(a)) a.blur(); }   // 明確作答：收起視窗，焦點移出隱藏的按鈕，W 可直接前進
  pairs.forEach(([k, v]) => { G = AAL.set(k, v); }); scene && scene.refresh(); updateUI();
}
$("panel").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.k) {   // 選項：只標記選擇，按「確定」才寫入
    const raw = b.dataset.v; pend = { at, k: b.dataset.k, v: isNaN(+raw) ? raw : +raw };
    b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
    const ok = $("panel").querySelector('[data-act="ok"]'); if (ok) ok.disabled = false; return; }
  const i = at, q = i >= 0 && STOPS[i].q;
  if (b.dataset.act === "ok" && q && q.type === "ranges") answer(q.fields.map((f) => [f.key, +document.getElementById("g3Qr_" + f.key).value]), true);
  if (b.dataset.act === "ok" && q && q.type === "choice") { const v = pendOf(q.key); pend = null; answer(v !== null ? [[q.key, v]] : [], true); }
  if (b.dataset.act === "def" && q) pend = null, answer(keysOf(q).map((k) => [k, defOf(k)]), true);
  if (b.dataset.act === "again") { G = AAL.reset(); resetGame(); syncStart(); panelDone = -1; if (scene) { scene.refresh(); scene.goStop(0); } else { at = 0; target = 0; } showStart(true); $("startTitle").focus({ preventScroll: true }); }
  if (b.dataset.act === "result") { close(true); AAL.showResults(); }   // 進到儀表板（D-2026-12-13-06；2026-12-21 起另有「直接填表」入口）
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
// 出發：收起起始卡，開始自由走動（第 1 站就在腳下，先回答再出發）
$("go").addEventListener("click", () => { showStart(false); root.focus({ preventScroll: true }); });

/* ---------- 操作（2026-12-17 改成自由走動；整合方案 #5） ----------
   電腦：W／S 前進後退、A／D 左右平移、← → 轉向、拖曳畫面暫時環顧（放開後回到前往下一站的方向）、Shift 加速、滾輪小段前進、空白鍵跳、K 對話、M 靜音、Esc 離開。
   手機：左下搖桿走動、拖曳畫面環顧、點一下畫面或右下「跳」按鈕跳躍。用 e.code 判斷實體按鍵，開著中文輸入法也能用。 */
const IN = { keys: new Set(), tap: new Set(), look: { dx: 0, dy: 0 }, dragging: false, wheel: 0, stick: { x: 0, y: 0 } };   // dragging：正在拖曳環顧（放開後場景把鏡頭轉回主視野）
const MOVE_KEYS = new Set(["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "ShiftLeft", "ShiftRight"]);
const noDrag = (el) => el && el.closest && el.closest(".panel, .g3-modal, .g3-talk, .g3-talkhint, .g3-stick, .start, .g3-nav, button, input, select, a, label");
let drag = null;   // { id, x, y, sx, sy, t0 }
addEventListener("pointerdown", (e) => {
  if (!isOpen || !started || e.button !== 0 || noDrag(e.target) || !root.contains(e.target)) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: performance.now(), on: false };
  if (e.pointerType === "mouse") { e.preventDefault(); document.documentElement.classList.add("dragging"); }
});
addEventListener("pointermove", (e) => {
  if (!isOpen || !drag || e.pointerId !== drag.id) return;
  if (!drag.on) {   // 移動超過 8 px 才算拖曳（2026-12-17 使用者：點一下或手抖就讓鏡頭偏掉）
    if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) return;
    drag.on = true; IN.dragging = true; drag.x = e.clientX; drag.y = e.clientY; return; }
  const k = e.pointerType === "mouse" ? 1 : 1.3;   // 手指拖曳轉快一點
  IN.look.dx += (e.clientX - drag.x) * k; IN.look.dy += (e.clientY - drag.y) * k; drag.x = e.clientX; drag.y = e.clientY;
});
const endDrag = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (e.type === "pointerup" && e.pointerType !== "mouse" && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8 && performance.now() - drag.t0 < 350) jump();   // 手機點一下畫面＝跳
  drag = null; IN.dragging = false; document.documentElement.classList.remove("dragging");
};
addEventListener("pointerup", endDrag); addEventListener("pointercancel", endDrag);
// 滾輪：題目面板自己能捲時讓它捲，其他時候＝小段前進／後退
root.addEventListener("wheel", (e) => {
  if (!isOpen || !started || e.ctrlKey) return;
  const pn = e.target.closest(".panel, .g3-modal"); if (pn && pn.scrollHeight > pn.clientHeight + 1) return;
  e.preventDefault(); IN.wheel = clamp(IN.wheel - e.deltaY * (e.deltaMode === 1 ? 16 : 1) * .03, -9, 9);
}, { passive: false });
// 手機搖桿：按住拖曳，離中心越遠走越快
const stick = $("stick"), knob = stick.firstElementChild; let stickId = null;
function moveStick(e) {
  const r = stick.getBoundingClientRect(), R = r.width / 2, dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R), L = Math.hypot(dx, dy), k = L > R ? R / L : 1;
  const dead = L < R * .12 ? 0 : 1;
  IN.stick.x = dx * k / R * dead; IN.stick.y = dy * k / R * dead; knob.style.transform = "translate(" + dx * k + "px," + dy * k + "px)";
}
function endStick(e) { if (e && e.pointerId !== stickId) return; stickId = null; IN.stick.x = IN.stick.y = 0; knob.style.transform = ""; }
stick.addEventListener("pointerdown", (e) => { stickId = e.pointerId; try { stick.setPointerCapture(e.pointerId); } catch (err) { /* 忽略 */ } moveStick(e); e.preventDefault(); });
stick.addEventListener("pointermove", (e) => { if (e.pointerId === stickId) moveStick(e); });
stick.addEventListener("pointerup", endStick); stick.addEventListener("pointercancel", endStick);
$("jump").addEventListener("click", () => jump());
const FOCUSABLE = "button, input, a[href], [tabindex]:not([tabindex='-1'])";
const typing = (t) => t && t.closest && (t.closest("textarea, select, .g3-modal") || (t.tagName === "INPUT" && t.type !== "range"));
addEventListener("keydown", (e) => {
  if (!isOpen) return;
  if (e.code === "Escape") { e.preventDefault(); if (talkOpen >= 0) closeTalk(); else close(); return; }
  if (e.code === "KeyK" && !e.repeat && talkNear >= 0) {   // K＝和旁邊的角色說話（再按一次下一句／關閉）
    if (typing(e.target)) return;
    e.preventDefault(); talkNext(); return;
  }
  if (e.code === "KeyM" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {   // M＝靜音／開聲音
    if (typing(e.target)) return;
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
  if (!started || typing(e.target)) return;   // 起始卡開著時，空白鍵與方向鍵照一般網頁操作
  if (e.code === "Space") {   // 空白鍵在遊戲裡一律＝跳（2026-12-13 使用者回報：焦點停在按鈕上時空白鍵會再按一次按鈕）；按鈕改用 Enter
    e.preventDefault(); if (!e.repeat) jump(); return;
  }
  if (dev && scene && !e.repeat) {
    if (/^Digit\d$/.test(e.code)) { scene.goStop(+e.code.slice(5)); return; }
    if (e.code === "KeyO") { scene.dev.setView(); return; }
    if (e.code === "KeyC") { scene.dev.setCut(); return; }
  }
  if (!MOVE_KEYS.has(e.code) || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target && e.target.tagName === "INPUT" && e.code.startsWith("Arrow")) return;   // 焦點在滑桿上時方向鍵讓給滑桿
  IN.keys.add(e.code); IN.tap.add(e.code); e.preventDefault();
});
addEventListener("keyup", (e) => { IN.keys.delete(e.code); });
addEventListener("blur", () => { IN.keys.clear(); endStick(); drag = null; document.documentElement.classList.remove("dragging"); });

function jump() { scene && scene.jump(); }
addEventListener("resize", () => { if (!isOpen) return; scene && scene.resize(); });

/* ---------- 開啟／關閉 ---------- */
function open() {
  if (isOpen) return;
  G = AAL.get();
  isOpen = true;
  root.hidden = false;
  document.documentElement.classList.add("j3d-open");
  syncStart(); showStart(!started);
  if (!sceneStarted) startScene();
  else if (scene) { scene.setChar(); scene.refresh(); scene.resize(); scene.resume(); }
  SND.music(true);   // 打開旅程（點按鈕＝使用者操作）就開始背景音樂
  (started ? root : $("startTitle")).focus({ preventScroll: true });
}
function close(toResults) {
  if (!isOpen) return;
  isOpen = false; IN.keys.clear(); endStick(); drag = null;
  document.documentElement.classList.remove("dragging", "j3d-open");
  root.hidden = true;
  scene && scene.pause();
  SND.music(false); SND.stopVoice();
  if (toResults !== true && opener && opener.isConnected) { try { opener.focus({ preventScroll: true }); } catch (e) { /* 忽略 */ } }
}
$("exit").addEventListener("click", () => close());
// 正式頁的「開始人生旅程」「玩人生旅程」按鈕：捕獲階段攔下，避免 app.js 的捲動
document.addEventListener("click", (e) => {
  const b = e.target.closest && e.target.closest('[data-intro-go="journey"], #jOpen');
  if (!b) return;
  e.preventDefault(); e.stopPropagation(); opener = b; open();
}, true);
window.AAL_JOURNEY = { open, close };

/* ---------- 3D 場景（第一次開啟才載入 js/daxian-scene.js） ---------- */
// ?nogl=1：模擬沒有 WebGL，測 2D 卡片模式用（2026-12-21）
const hasGL = !new URLSearchParams(location.search).has("nogl") && (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } })();
const sceneCtx = {
  root, canvas: $("gl"), reduce, dev, stops: STOPS, npcs: NPCS, assets: ASSETS, input: IN,
  gate: () => gateIdx(), answered, val, isAns, G: () => G, calc, charName, fmtW,
  wealthAt: (pos) => wealthAt(ageAtPos(pos)),
  panelOn: () => $("panel").classList.contains("on"), isOpen: () => isOpen,
  onFrame,
  coin: (kind, pos) => { const v = kind === "grow" ? growPts(ageAtPos(pos)) : COIN_PTS; GAME.score += v; GAME[kind]++; SND.fx("coin"); updateScore(); return v; },
  trap: (dodged) => { if (dodged) { GAME.dodge++; updateScore(); return 0; } GAME.hit++; GAME.score += TRAP_PTS; SND.fx("trap"); updateScore(); return TRAP_PTS; }
};
function startScene() {
  sceneStarted = true;
  if (!hasGL) { root.classList.add("no-gl"); return; }
  root.classList.add("loading");
  import("./daxian-scene.js").then((m) => m.buildScene(sceneCtx)).then((s) => { scene = s; root.classList.remove("loading"); scene.resize(); if (isOpen) scene.resume(); })
    .catch((e) => { console.error(e); root.classList.remove("loading"); root.classList.add("no-gl"); });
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
