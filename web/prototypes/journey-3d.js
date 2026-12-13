/* 人生旅程 3D 捲動原型（2026-12-12）
   - 捲動位置決定小人在 3D 道路上的位置。第 1 段較短；之後每段約 2.5 個螢幕走路（歲月流逝）＋0.6 個螢幕停站出題。
   - 還沒回答的站後面不延伸捲軸（不是硬擋捲動），答完才能繼續往前走；也可以按「先用範例」。
   - 數字是簡化示意，不接正式頁的 S 與 compute()；定案後整合時改接。
   - 背景（交通、捷運、陶朱隱園、戰機坦克、看板、路邊角色）都是程式畫的低多邊形，不用照片或外部模型。
   - 減少動態：小人直接跳站、背景不動，天色照樣隨站切換；沒有 WebGL：只留題目面板，照樣可以玩完。 */

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (id) => document.getElementById(id);
const fmt = (n) => (n < 0 ? "−" : "") + "NT$" + Math.abs(Math.round(n)).toLocaleString("zh-TW");
const fmtW = (n) => (n < 0 ? "−" : "") + (Math.round(Math.abs(n) / 1000) / 10).toLocaleString("zh-TW") + " 萬";
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const walkEase = (x) => .7 * x + .3 * x * x * (3 - 2 * x);   // 長距離走路：中段等速，頭尾稍緩

/* ---------- 資料（統計值取自正式頁 LIFE_STATS，四捨五入；配置組合同正式頁 MODELS） ---------- */
const LIFE = { marry: { m: 33, f: 31, x: 32 }, retire: { m: 62, f: 61, x: 61 }, lifeExp: { m: 77.32, f: 84.06, x: 80.59 } };
const MODELS = [
  { name: "保守型", w: { stock: 20, bond: 50, gold: 10, reit: 5, cash: 15 } },
  { name: "穩健偏保守", w: { stock: 35, bond: 40, gold: 10, reit: 5, cash: 10 } },
  { name: "穩健型", w: { stock: 50, bond: 30, gold: 8, reit: 7, cash: 5 } },
  { name: "成長型", w: { stock: 65, bond: 20, gold: 7, reit: 5, cash: 3 } },
  { name: "積極型", w: { stock: 80, bond: 10, gold: 5, reit: 3, cash: 2 } }
];
const ASSETS = [["stock", "股票", "#6E9CD0"], ["bond", "債券", "#7DBA88"], ["gold", "黃金", "#E0BC4E"], ["reit", "REITs", "#D98B68"], ["cash", "現金", "#A0B3B6"]];
const DEBT_PAY = 5000;            // 範例每月貸款本息（正式頁 DEFAULTS.debtPay）
const ESSENTIAL = 28500 / 36500;  // 範例開銷中「伙食＋固定＋醫藥」的比例，用來估必要生活費（示意）

// 每站一個主問題（暫定，待使用者確認）；def＝「先用範例」的值，多數取自正式頁 DEFAULTS
const STOPS = [
  { t: "出發", icon: "01-signpost", q: { type: "range", key: "income", label: "每月稅後薪資", min: 25000, max: 150000, step: 1000, def: 58000, money: true } },
  { t: "整理行囊", icon: "02-briefcase-cash", q: { type: "range", key: "cash", label: "現在有多少現金與存款？", min: 0, max: 3000000, step: 10000, def: 450000, money: true } },
  { t: "每月開銷", icon: "03-calculator-receipt", q: { type: "range", key: "spend", label: "一個月大概花多少？（貸款本息另計）", min: 5000, max: 120000, step: 500, def: 36500, money: true } },
  { t: "雨天基金", icon: "04-piggy-umbrella", q: { type: "choice", key: "efMonths", label: "萬一收入中斷，預備金要撐幾個月？", opts: [[3, "3 個月"], [6, "6 個月"], [9, "9 個月"], [12, "12 個月"]], def: 6 } },
  { t: "結婚", icon: "05-ring", art: "05-marriage", q: { type: "choice", key: "marry", label: "你打算結婚嗎？", opts: [["yes", "打算結婚"], ["no", "不打算"], ["done", "已經結婚"]], def: "yes" } },
  { t: "第一個孩子", icon: "06-stroller", art: "06-baby", q: { type: "choice", key: "child", label: "你打算生孩子嗎？", opts: [["yes", "打算生"], ["no", "不打算"], ["done", "已經有孩子"]], def: "yes" } },
  { t: "買房或租屋", icon: "07-house-key", art: "07-home", q: { type: "choice", key: "house", label: "你打算買房還是租屋？", opts: [["buy", "買房"], ["rent", "租屋"], ["own", "已經有房"]], def: "buy" } },
  { t: "市場風暴", icon: "08-storm-crash", art: "08-market-drop", q: { type: "choice", key: "w1", label: "定期定額的部位一年內跌了 20%，你會？", opts: [[0, "全部賣掉"], [1, "賣掉一部分"], [2, "停扣觀望"], [3, "照常扣款"], [4, "加碼扣款"]], def: 3 } },
  { t: "退休", icon: "09-rocking-chair", art: "09-retirement", q: { type: "range", key: "retireAge", label: "預計幾歲退休？", min: 45, max: 70, step: 1, def: null, unit: " 歲" } },
  { t: "人生結算", icon: "10-finish-flag", art: "08-thumbs-up", q: null }
];
const N = STOPS.length;
// 站與站之間的小知識看板（暫定主題；看板文字待從知識庫 v1.0 摘要、使用者確認後才放）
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
// 路邊揮手的虛構角色（插圖待 Gemini 產生，先用 William 揮手圖佔位）
const NPCS = [{ name: "財經名嘴", pos: .72 }, { name: "財經記者", pos: 5.72 }, { name: "某國總統", pos: 6.72 }];

const ST = { char: "alex", g: "x", age: 30, ans: {} };     // ans：已回答的主問題
const defOf = (k) => k === "retireAge" ? LIFE.retire[ST.g] : STOPS.find((s) => s.q && s.q.key === k).q.def;
const val = (k) => k in ST.ans ? ST.ans[k] : defOf(k);
// 旅程小遊戲（2026-12-13 使用者要求）：跳起來吃金幣，另計「旅程得分」，不影響任何試算數字
const GAME = { score: 0, coin: 0, grow: 0, dodge: 0, hit: 0 };
const COIN_PTS = 10, TRAP_PTS = -20;
const growPts = (age) => Math.round(COIN_PTS * Math.pow(1.05, Math.max(0, val("retireAge") - age)));   // 成長幣：離退休越久越大（示意複利 5%）
function updateScore() { $("hudScore").textContent = GAME.score; $("hudScore").classList.toggle("neg", GAME.score < 0); }
function resetGame() { Object.keys(GAME).forEach((k) => { GAME[k] = 0; }); updateScore(); scene && scene.resetItems(); }
const answered = (i) => !STOPS[i].q || STOPS[i].q.key in ST.ans;
const gateIdx = () => { for (let i = 0; i < N; i++) if (!answered(i)) return i; return N - 1; };
function ages() {   // 各站年齡：不倒退、不超過退休年齡
  const a = ST.age, m = Math.max(a + 1, LIFE.marry[ST.g]), r = Math.max(a + 1, val("retireAge"));
  const raw = [a, a, a, a, val("marry") === "done" ? a : m, val("child") === "done" ? a : m + 2, a + 5, a + 10, r, r];
  for (let i = 0; i < N; i++) { raw[i] = Math.min(raw[i], r); if (i) raw[i] = Math.max(raw[i], raw[i - 1]); }
  return raw;
}
const ageAt = (i) => ages()[clamp(i, 0, N - 1)];
function ageAtPos(pos) { if (pos <= 0) return ageAt(0); const i = Math.floor(pos), A = ages(); if (i >= N - 1) return A[N - 1]; return Math.floor(A[i] + (A[i + 1] - A[i]) * (pos - i)); }
function calc() {
  const income = val("income"), spend = val("spend"), fcf = income - spend - DEBT_PAY;
  const efNeed = spend * ESSENTIAL * val("efMonths"), efGap = Math.max(0, efNeed - val("cash"));
  let level = val("w1");                          // 示意：意願直接對應組合，預備金不足時最多到穩健型
  if (efGap > 0) level = Math.min(level, 2);
  return { income, spend, fcf, sr: income > 0 ? fcf / income : 0, efNeed, efGap, level };
}
// 累積存款（示意）：現金＋每月可存 × 經過月數，不計報酬、也不扣人生目標支出
const wealthAt = (age) => val("cash") + calc().fcf * 12 * Math.max(0, age - ST.age);

/* ---------- 捲軸與題目面板（不需要 WebGL） ---------- */
const SEG_VH = STOPS.map((_, i) => i === 0 ? 1.4 : 3.1), DWELL_VH = .6;
const segBox = $("segs");
for (let i = 0; i < N; i++) { const d = document.createElement("div"); d.className = "seg"; segBox.appendChild(d); }
const segEls = [...segBox.children], segOff = [], segLen = [];
function layout() {
  const vh = innerHeight, g = gateIdx(); let o = 0;
  segEls.forEach((el, i) => { const L = SEG_VH[i] * vh; el.style.height = L + "px"; el.style.display = i <= g ? "" : "none"; segOff[i] = o; segLen[i] = L; o += L; });
}

let target = -1, at = -1, shownAt = -2, shownKey = "";
function readScroll() {
  const y = Math.max(0, scrollY), g = gateIdx();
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
function goStop(i) { layout(); scrollTo({ top: stopTop(i), behavior: reduce ? "auto" : "smooth" }); }

function updateUI() {
  const c = calc(), hud = $("hud"), s = Math.max(0, Math.min(N - 1, at >= 0 ? at : Math.ceil(target)));
  const age = at >= 0 ? ageAt(at) : ageAtPos(target);
  hud.classList.toggle("hide", scrollY < innerHeight * .25);
  $("hudStop").innerHTML = (at >= 0 ? STOPS[s].t : "往「" + STOPS[s].t + "」") + "<small>" + (s + 1) + "／" + N + "</small>";
  $("hudFcf").textContent = fmt(c.fcf); $("hudFcf").classList.toggle("neg", c.fcf < 0);
  $("hudAge").textContent = age + " 歲";
  const w = wealthAt(age); $("hudWealth").textContent = fmtW(w); $("hudWealth").classList.toggle("neg", w < 0);
  $("hudBar").style.width = (clamp((target + 1) / N, 0, 1) * 100) + "%";
  const key = JSON.stringify(ST.ans) + ST.char + ST.age + (at === N - 1 ? "/" + GAME.score + GAME.dodge + GAME.hit : "");
  if (at !== shownAt || key !== shownKey) { renderPanel(at); shownAt = at; shownKey = key; }
  $("cont").style.opacity = at >= 0 && at < N - 1 && answered(at) ? "1" : "0";
  // 經過小知識看板時，畫面下方顯示看板主題（3D 字太小時也看得到）
  const b = Math.round(target - .5), tip = $("tip");
  if (at < 0 && b >= 0 && b < BOARDS.length && Math.abs(target - (b + .5)) < .28) { const B = BOARDS[b]; tip.innerHTML = "<b>小知識｜" + B.t + "</b>　" + B.c + '<span class="src">（知識庫 ' + B.code + "）</span>"; tip.classList.add("on"); }
  else tip.classList.remove("on");
}

function optBtn(k, v, label) { return '<button type="button" data-k="' + k + '" data-v="' + v + '" aria-pressed="' + (val(k) === v && k in ST.ans) + '">' + label + "</button>"; }
function resultHTML(i) {
  const c = calc(), J = val;
  switch (i) {
    case 0: return "扣掉範例開銷 " + fmt(c.spend) + "、貸款本息 " + fmt(DEBT_PAY) + "，每月可存 <b>" + fmt(c.fcf) + "</b>。";
    case 1: return "相當於 <b>" + (c.spend > 0 ? (J("cash") / c.spend).toFixed(1) : "—") + "</b> 個月的開銷。";
    case 2: return "每月可存 <b>" + fmt(c.fcf) + "</b>，儲蓄率 <b>" + Math.round(c.sr * 100) + "%</b>。" + (c.fcf < 0 ? "入不敷出，後面的目標會很吃力。" : "");
    case 3: return "必要生活費 × " + J("efMonths") + " 個月 ≈ <b>" + fmtW(c.efNeed) + "</b>，" + (c.efGap > 0 ? "還差 <b>" + fmtW(c.efGap) + "</b>。" : "現金已經夠了。");
    case 4: return J("marry") === "yes" ? "預設 " + ageAt(4) + " 歲結婚（內政部平均初婚年齡）；婚禮花費之後在細節調整設定。" : J("marry") === "done" ? "已經發生的事不新增目標。" : "不新增結婚目標。";
    case 5: return J("child") === "yes" ? "學齡前花費、教育金先用範例程度，之後可以改。" : J("child") === "done" ? "孩子的日常花費已含在每月開銷裡。" : "不新增育兒目標。";
    case 6: return J("house") === "buy" ? "總價、頭期款、利率先用範例，之後在細節調整選縣市與坪數。" : J("house") === "rent" ? "房租已含在每月開銷的固定成本裡。" : "房貸與房產請在細節調整補填。";
    case 7: return "目前建議：<b>" + MODELS[c.level].name + "</b>（示意：正式版取能力、意願、可接受虧損三者最保守）。";
    case 8: return "依平均壽命，退休後大約還有 <b>" + Math.max(0, Math.round(LIFE.lifeExp[ST.g] - J("retireAge"))) + "</b> 年（粗估）。";
  }
  return "";
}
function renderPanel(i) {
  const p = $("panel");
  if (i < 0) { p.classList.remove("on"); return; }
  const s = STOPS[i], q = s.q;
  let h = '<div class="k">第 ' + (i + 1) + " 站／共 " + N + " 站 · " + ageAt(i) + ' 歲</div><h2 id="pTitle">' + s.t + "</h2>";
  if (q && q.type === "choice") h += '<span class="ql">' + q.label + '</span><div class="opts" role="group" aria-label="' + q.label + '">' + q.opts.map(([v, l]) => optBtn(q.key, v, l)).join("") + "</div>";
  if (q && q.type === "range") {
    const v = val(q.key), show = (x) => q.money ? fmt(x) : x + (q.unit || "");
    const min = q.key === "retireAge" ? ST.age + 1 : q.min;
    h += '<label class="ql" for="qr">' + q.label + '</label><div class="range"><input id="qr" type="range" min="' + min + '" max="' + q.max + '" step="' + q.step + '" value="' + clamp(v, min, q.max) + '" data-k="' + q.key + '"><output id="qro" for="qr">' + show(clamp(v, min, q.max)) + "</output></div>";
  }
  if (q && answered(i)) h += '<div class="res">' + resultHTML(i) + "</div>";
  if (!q) h += settleHTML();
  h += '<div class="acts">';
  if (q && q.type === "range" && !answered(i)) h += '<button type="button" class="btn main" data-act="ok">就這樣</button>';
  if (q && !answered(i)) h += '<button type="button" class="btn" data-act="def">先用範例</button>';
  if (!q) h += '<button type="button" class="btn main" data-act="again">回到起點重玩</button>';
  h += "</div>";
  if (i === 0) h += '<p class="note">原型只問主問題；其他收入、負債、各項開銷等先用範例，正式版可到「細節調整」修改。</p>';
  p.innerHTML = h; p.classList.add("on");
  $("srStop").textContent = "到達第 " + (i + 1) + " 站：" + s.t;
}
function settleHTML() {
  const c = calc(), m = MODELS[c.level], ev = [];
  if (val("marry") === "yes") ev.push("結婚（" + ageAt(4) + " 歲）");
  if (val("child") === "yes") ev.push("第一個孩子（" + ageAt(5) + " 歲）");
  if (val("house") === "buy") ev.push("買房（" + ageAt(6) + " 歲）");
  ev.push("退休（" + val("retireAge") + " 歲）");
  return '<div class="res">每月可存 <b>' + fmt(c.fcf) + "</b>　預備金缺口 <b>" + fmtW(c.efGap) + "</b><br>人生目標：" + ev.join("、") + "</div>" +
    '<p class="ql" style="margin:12px 0 0">建議配置（示意）：' + m.name + '</p><div class="alloc">' + ASSETS.map(([k, , col]) => '<span style="width:' + m.w[k] + "%;background:" + col + '"></span>').join("") + "</div>" +
    '<div class="legend">' + ASSETS.map(([k, n, col]) => '<span><i style="background:' + col + '"></i>' + n + " " + m.w[k] + "%</span>").join("") + "</div>" +
    '<p class="note" style="margin:12px 0 0">旅程得分 <b>' + GAME.score + "</b>：金幣 " + GAME.coin + " 枚、成長幣 " + GAME.grow + " 枚，閃過消費陷阱 " + GAME.dodge + " 個、踩到 " + GAME.hit + " 個。" +
    "成長幣越早拿越大：同一筆錢越早投入，複利的時間越長。得分只是小遊戲，不影響上面的試算。</p>";
}

function answer(k, v) { ST.ans[k] = v; layout(); scene && scene.refresh(); readScroll(); }
$("panel").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  if (b.dataset.k) { const raw = b.dataset.v, v = isNaN(+raw) ? raw : +raw; return answer(b.dataset.k, v); }
  const i = at, q = i >= 0 && STOPS[i].q;
  if (b.dataset.act === "ok" && q) answer(q.key, +$("qr").value);
  if (b.dataset.act === "def" && q) answer(q.key, defOf(q.key));
  if (b.dataset.act === "again") { ST.ans = {}; resetGame(); layout(); scene && scene.refresh(); scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); }
});
$("panel").addEventListener("input", (e) => {
  const r = e.target; if (r.id !== "qr") return;
  const q = STOPS[at].q, v = +r.value;
  $("qro").textContent = q.money ? fmt(v) : v + (q.unit || "");
  if (q.key in ST.ans) { ST.ans[q.key] = v; shownKey = JSON.stringify(ST.ans) + ST.char + ST.age; const res = $("panel").querySelector(".res"); if (res) res.innerHTML = resultHTML(at); scene && scene.refresh(); updateUIQuiet(); }
});
function updateUIQuiet() { const c = calc(); $("hudFcf").textContent = fmt(c.fcf); $("hudFcf").classList.toggle("neg", c.fcf < 0); }

// 開場：選角色、年齡
document.querySelectorAll(".chars button").forEach((b) => b.addEventListener("click", () => {
  document.querySelectorAll(".chars button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
  ST.char = b.dataset.char; ST.g = b.dataset.g; scene && scene.setChar(); updateUI();
}));
$("age").addEventListener("input", (e) => { ST.age = +e.target.value; $("ageOut").textContent = ST.age + " 歲"; updateUI(); });
$("go").addEventListener("click", () => goStop(0));

// 拖曳：滑鼠左右拖曳＝環顧（上下用滾輪或 W／S）。
// 手指（2026-12-13 使用者指定）：往下拉（往自己拉）＝前進、往上推＝後退、左右滑＝環顧；放開後依速度再滑行一小段。
// 這和一般網頁「往上滑才往下捲」相反，所以觸控時整個捲軸區由程式接手（CSS touch-action: none）。
const LOOK = { dir: 0, yaw: 0 }, DRAG_K = .006, TOUCH_K = 3;   // TOUCH_K：手指移動 1px＝捲動 3px
const noDrag = (el) => el && el.closest && el.closest(".panel, button, input, select, a, label");
let drag = null, glideV = 0, gliding = false;   // drag：{ id, x, y, t, v, mode: "wait" | "look" | "walk" }
function glide(now) {   // 放開手指後的慣性前進
  if (!gliding) return;
  const dt = Math.min(.05, (now - glide.last) / 1000); glide.last = now;
  glideV *= Math.exp(-dt * 4); if (Math.abs(glideV) < 30) { gliding = false; return; }
  scrollBy(0, glideV * dt); requestAnimationFrame(glide);
}
addEventListener("pointerdown", (e) => {
  if (e.button !== 0 || noDrag(e.target)) return;
  gliding = false;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t0: performance.now(), t: performance.now(), v: 0, mode: e.pointerType === "mouse" ? "look" : "wait" };
  if (e.pointerType === "mouse") { e.preventDefault(); document.documentElement.classList.add("dragging"); }
});
addEventListener("pointermove", (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y, now = performance.now();
  if (drag.mode === "wait") { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; drag.mode = Math.abs(dx) > Math.abs(dy) ? "look" : "walk"; }
  if (drag.mode === "look") LOOK.yaw += dx * DRAG_K;
  else { const d = dy * TOUCH_K; scrollBy(0, d); const dt = Math.max(1, now - drag.t) / 1000; drag.v = drag.v * .6 + (d / dt) * .4; }
  drag.x = e.clientX; drag.y = e.clientY; drag.t = now;
});
const endDrag = (e) => {
  if (!drag || e.pointerId !== drag.id) return;
  if (e.type === "pointerup" && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8 && performance.now() - drag.t0 < 350) jump();   // 點一下畫面＝跳
  if (drag.mode === "walk" && !reduce && performance.now() - drag.t < 80) { glideV = drag.v; gliding = true; glide.last = performance.now(); requestAnimationFrame(glide); }
  drag = null; document.documentElement.classList.remove("dragging");
};
addEventListener("pointerup", endDrag); addEventListener("pointercancel", endDrag);
// 鍵盤：W／S 前進後退（等於往下／往上捲動），A／D 左右環顧；← → 同 A／D（焦點在滑桿上時讓給滑桿）。
// 用 e.code 判斷實體按鍵位置，開著中文輸入法也能用。還沒回答的站後面沒有捲軸，所以 W 會停在站上。
const KEYMAP = { KeyW: "F", KeyS: "B", KeyA: "L", KeyD: "R", ArrowLeft: "L", ArrowRight: "R" };
const KEYS = new Set(); let MOVE = 0, moving = false, lastM = 0;
function syncKeys() {
  LOOK.dir = (KEYS.has("L") ? 1 : 0) - (KEYS.has("R") ? 1 : 0);
  MOVE = (KEYS.has("F") ? 1 : 0) - (KEYS.has("B") ? 1 : 0);
  if (MOVE && !moving) { moving = true; lastM = performance.now(); requestAnimationFrame(moveStep); }
}
function moveStep(now) {   // 速度：每一段路（不含停站區）按住 W 約 1 秒走完（2026-12-13 使用者要求）；各段長度不同，所以依目前這段換算
  if (!MOVE) { moving = false; return; }
  const dt = Math.min(.5, (now - lastM) / 1000); lastM = now;   // 掉幀時照實際時間補足距離
  let i = 0; while (i < segOff.length - 1 && scrollY >= segOff[i] + segLen[i]) i++;
  const walkLen = Math.max(innerHeight * .5, (segLen[i] || innerHeight) - DWELL_VH * innerHeight);
  scrollBy(0, MOVE * walkLen * dt);
  requestAnimationFrame(moveStep);
}
addEventListener("keydown", (e) => {
  if (e.code === "Space") {   // 空白鍵＝跳；焦點在按鈕或輸入框時讓給它們
    if (e.target && e.target.closest && e.target.closest("button, input, select, textarea, a")) return;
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
addEventListener("scroll", () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; readScroll(); }); } }, { passive: true });
addEventListener("resize", () => { layout(); readScroll(); scene && scene.resize(); });
layout(); readScroll();

/* ---------- 3D 場景 ---------- */
let scene = null;
const hasGL = (() => { try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; } })();
if (hasGL) buildScene().then((s) => { scene = s; scene.refresh(); }).catch((e) => { console.error(e); document.body.classList.add("no-gl"); });
else document.body.classList.add("no-gl");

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
    const icon = makeSprite("../img/icons/" + s.icon + ".webp", 1.6); icon.position.y = 2.3;
    sign.add(post, icon, blob(.6)); g.add(sign);
    const props = new THREE.Group(); props.position.copy(p.clone().addScaledVector(side, -6.2).addScaledVector(t, -.5)); g.add(props);
    sc.add(g);
    return { ring, icon, props, side, t, p };
  });

  /* 角色：背面兩張走路圖交替；每步左右擺、上下彈、落地揚起灰塵；身旁的光球代表累積存款 */
  const hero = new THREE.Group(), heroShadow = blob(.75);
  let heroSprite = null, walkA = null, walkB = null;
  function setChar() {
    walkA = tex("../img/characters/" + ST.char + "/01-back.webp"); walkB = tex("../img/characters/" + ST.char + "/02-back-walk.webp");
    if (!heroSprite) { heroSprite = makeSprite("../img/characters/" + ST.char + "/01-back.webp", 2.3); hero.add(heroSprite); }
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
      [[c.income, "#5BE3B0", -.8], [c.spend + DEBT_PAY, "#F2A65A", .8]].forEach(([v, col, x]) => { const h = Math.max(.15, v * k);
        g.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, h, 1.1).translate(x, h / 2, 0), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: .25 }))); }); g.add(blob(1.8)); }
    clearProps(3); stops[3].props.add(makeSprite("../img/icons/04-piggy-umbrella.webp", 1.6 + val("efMonths") * .22), blob(1.4));   // 撲滿：月數越多越大
    [[4, "marry", ["yes", "done"]], [5, "child", ["yes", "done"]], [8, "retireAge", null]].forEach(([i, k, ok]) => { clearProps(i);
      if (k in ST.ans && (!ok || ok.includes(ST.ans[k]))) stops[i].props.add(makeSprite("../img/characters/" + ST.char + "/" + STOPS[i].art + ".webp", 3), blob(1.2)); });
    clearProps(6); if ("house" in ST.ans) { const hs = ST.ans.house; stops[6].props.add(house(hs === "rent")); if (hs !== "rent") { const a = makeSprite("../img/characters/" + ST.char + "/07-home.webp", 2.6); a.position.set(2.6, 0, 1.4); stops[6].props.add(a); } }
    clearProps(7); { const w = val("w1"), pose = !("w1" in ST.ans) ? "08-market-drop" : w <= 1 ? "06-worried" : w === 2 ? "08-market-drop" : "08-thumbs-up";
      stops[7].props.add(makeSprite("../img/characters/" + ST.char + "/" + pose + ".webp", 3), blob(1.2)); }
    clearProps(9); { const m = MODELS[c.level], g = stops[9].props;   // 結算：配置柱
      ASSETS.forEach(([k, , col], j) => { const h = Math.max(.1, m.w[k] / 100 * 6); g.add(new THREE.Mesh(new THREE.CylinderGeometry(.45, .45, h, 18).translate((j - 2) * 1.15, h / 2, 0), new THREE.MeshStandardMaterial({ color: col, roughness: .5 }))); });
      const flag = makeSprite("../img/icons/10-finish-flag.webp", 2.2); flag.position.set(3.4, 0, -1); g.add(flag); }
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
  const npcs = NPCS.map((n) => { const { p, s } = frame(uOf(n.pos)), g = new THREE.Group(); g.position.copy(p).addScaledVector(s, 3.8);
    const spr = makeSprite("../img/characters/william/04-wave.webp", 2.3); const tag = label(n.name + "（插圖待補）", .34); tag.position.y = 2.55; g.add(spr, tag, blob(.7)); sc.add(g); return { g, spr }; });
  const wrap = (c, text, maxW) => { const lines = [""]; for (const ch of text) { const l = lines[lines.length - 1]; if (c.measureText(l + ch).width > maxW && l) lines.push(ch); else lines[lines.length - 1] = l + ch; } return lines; };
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
  const TRAP_NAMES = ["衝動購物", "卡債循環利息"], items = [];
  function addItem(kind, pos, name = "") {
    const { p, t } = frame(uOf(pos)), g = new THREE.Group();
    if (kind === "trap") {   // 一張躺在路上的紅色卡片＋名牌
      const card = new THREE.Group(); card.add(box(1.1, .1, .7, trapMat, 0, .25), box(1.1, .03, .14, trapStripe, 0, .31, -.18)); card.rotation.y = .3; g.add(card);
      const lb = label(name, .32); lb.position.y = .55; g.add(lb);
      g.position.copy(p);
    } else {
      const spin = new THREE.Group(), m = new THREE.Mesh(coinGeo, kind === "grow" ? growMat : coinMat); m.rotation.x = Math.PI / 2; m.scale.setScalar(kind === "grow" ? 1 : .85); spin.add(m); g.add(spin); g.userData.spin = spin;
      g.position.copy(p).setY(2.75);
    }
    g.lookAt(g.position.clone().add(t)); sc.add(g); items.push({ kind, pos, g, name, done: false });
  }
  [-.55, -.5, -.45].forEach((q) => addItem("coin", q));   // 起點前的練習金幣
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
        if (jumpY > .3) { GAME.dodge++; pop("閃過" + it.name, "#7FE0CF", at2); it.g.scale.setScalar(.6); }
        else { GAME.hit++; GAME.score += TRAP_PTS; pop(TRAP_PTS + " " + it.name, "#F2A65A", at2); it.g.visible = false; }
      } else if (jumpY > .4) {
        it.done = true; it.g.visible = false;
        const v = it.kind === "grow" ? growPts(ageAtPos(it.pos)) : COIN_PTS;
        GAME.score += v; GAME[it.kind]++; pop("+" + v + (it.kind === "grow" ? " 複利成長" : ""), it.kind === "grow" ? "#7FE0CF" : "#F5D76E", at2);
      } else continue;
      updateScore();
    }
  }

  /* 每格畫面 */
  let disp = target, dwell = 0, last = performance.now(), running = true, stepPh = 0, frameOn = 0, lastStep = 0;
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
    npcs.forEach((n, j) => { n.spr.material.rotation = reduce ? 0 : Math.sin(tt * 3 + j) * .07; n.spr.position.y = reduce ? 0 : Math.abs(Math.sin(tt * 3 + j)) * .06; });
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
    renderer.render(sc, cam);
    requestAnimationFrame(tick);
  }
  document.addEventListener("visibilitychange", () => { const on = document.visibilityState === "visible"; if (on && !running) { running = true; last = performance.now(); requestAnimationFrame(tick); } else if (!on) running = false; });
  cv.addEventListener("webglcontextlost", (e) => { e.preventDefault(); running = false; document.body.classList.add("no-gl"); });
  function resize() { renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.fov = narrow() ? 62 : 52; cam.updateProjectionMatrix(); }
  setChar(); requestAnimationFrame(tick);
  return { refresh, setChar, resize, jump, resetItems };
}
