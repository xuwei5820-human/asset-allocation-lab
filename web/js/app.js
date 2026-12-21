// 資產配置實驗室主程式（計算、表單、圖表、介紹頁動畫、人生旅程）；由 web/index.html 載入
(function () {
  "use strict";

  /* ---------- 參數 ---------- */
  // 待確認：緊急預備金覆蓋月數採劉玉皙老師的底線說法（6 個月），
  // 必要生活費只算「伙食、固定成本、醫藥雜支」三項。另一個 thread 查證中，確認後更新這兩個設定。
  const EF_MONTHS_DEFAULT = 6;          // 待確認
  const EF_INCLUDE_DEBT_DEFAULT = false; // 待確認：wiki 知識庫口徑會加計不可避免的還款；老師口徑只算三項

  const ASSETS = [
    { key: "stock", name: "股票", color: "--c-stock" },
    { key: "bond", name: "債券", color: "--c-bond" },
    { key: "gold", name: "黃金", color: "--c-gold" },
    { key: "reit", name: "REITs", color: "--c-reit" },
    { key: "cash", name: "現金", color: "--c-cash" }
  ];
  // 教學用範例組合（百分比），非市場預測；依風險屬性由保守到積極
  const MODELS = [
    { name: "保守型", w: { stock: 20, bond: 50, gold: 10, reit: 5, cash: 15 } },
    { name: "穩健偏保守", w: { stock: 35, bond: 40, gold: 10, reit: 5, cash: 10 } },
    { name: "穩健型", w: { stock: 50, bond: 30, gold: 8, reit: 7, cash: 5 } },
    { name: "成長型", w: { stock: 65, bond: 20, gold: 7, reit: 5, cash: 3 } },
    { name: "積極型", w: { stock: 80, bond: 10, gold: 5, reit: 3, cash: 2 } }
  ];
  const ACCEPT_LOSS = [5, 10, 15, 25, 35]; // 問卷 W3 選項對應可接受最大年虧損 %
  const EF_FILL_MONTHS = 12;   // 教學假設：預備金缺口以 12 個月補足（6.3）
  const PROJ_BAND = 2;         // 教學假設：資產累積高低情境＝年報酬 ±2%（6.4）
  // 官方統計近五年平均（計畫書 v0.4 §8.3，查核基準日 2026-12-10）：m＝男、f＝女、x＝不想透露（用男女平均或全體）
  const LIFE_STATS = {
    asOf: "2026-12-10",
    marryAge: { m: 32.64, f: 30.70, x: 31.67 },          // 平均初婚年齡，內政部 109–113 年
    firstChildMother: 31.25,                             // 生母生第一胎平均年齡，內政部 108–112 年
    pensionAge: { m: 61.54, f: 61.21, x: 61.36 },        // 勞保老年年金平均請領年齡，勞保局 110–114 年
    pensionLegalAge: 65,                                 // 勞保老年年金法定請領年齡（115 年起）
    lifeExp: { m: 77.32, f: 84.06, x: 80.59 },           // 平均壽命，內政部簡易生命表 110–114 年
    cpi5: 2.25                                           // CPI 年增率，主計總處 2021–2025 年平均（%）
  };
  const GENDERS = ["m", "f", "x"];
  /** 依性別的遊戲預設年齡（§8.3）：迎接第一個孩子＝max(31, 結婚年齡) */
  function lifeDefaults(gender) {
    const g = GENDERS.includes(gender) ? gender : "x";
    const marry = Math.round(LIFE_STATS.marryAge[g]);
    return { marry, child: Math.max(Math.round(LIFE_STATS.firstChildMother), marry), retire: Math.round(LIFE_STATS.pensionAge[g]), lifeExp: LIFE_STATS.lifeExp[g] };
  }
  const PROJ_DEFAULTS = { inflation: LIFE_STATS.cpi5, minYears: 10 };   // 通膨預設＝近五年 CPI 平均；目標成本成長率也用這個值（§8.1）；沒有目標時預測 10 年
  // 人生旅程模式（§8.2、8.4–8.6）：遊戲專用狀態，compute() 不讀
  const JOURNEY_DEFAULTS = { marry: null, marryAge: null, child: null, childAge: null, childNow: null, house: null, houseAge: null, retireAge: null,
    seed: 0, eventCount: 2, events: [], prev: null, step: 0, answered: [] };
  // 3D 人生旅程（D-2026-12-13-05）：每站主問題對應的欄位；answered 記錄玩家答過哪些（存檔用）
  const GAME_KEYS = ["income", "cash", "essential", "flexible", "efMonths", "marry", "child", "house", "w1", "retireAge"];
  const JOURNEY_LAST_STEP = 10;                                     // 卡片 0–10
  const GOAL_SRCS = ["marry", "child", "house", "retire"];          // 遊戲建立的目標記錄是哪一關建的（§8.6）
  const EVENT_IDS = ["E1", "E2", "E3", "E4", "E5", "E6"];
  // 利率 2.31%：央行五大銀行新承做購屋貸款利率 115 年 10 月 2.312%（查核日 2026-12-11）
  const HOUSING_DEFAULTS = { price: 12000000, downPct: 20, rate: 2.31, years: 30, county: "", ping: 30 };
  // 目標類型（kind）：程式一律用 kind 辨認目標，使用者改名稱不影響連動（審查 L-4；人生旅程模式會依關卡新增／移除目標）
  const GOAL_KINDS = ["custom", "house", "child", "edu", "wedding", "retire", "car", "study"];
  // 舊存檔沒有 kind：只在載入時依名稱推斷一次，之後以 kind 為準
  const KIND_FROM_NAME = [[/購屋|買房|頭期/, "house"], [/育兒/, "child"], [/教育金/, "edu"], [/結婚/, "wedding"], [/退休/, "retire"], [/購車|買車/, "car"], [/進修|留學/, "study"]];
  const kindFromName = (name) => { const m = KIND_FROM_NAME.find(([re]) => re.test(name || "")); return m ? m[1] : "custom"; };
  const goalIndexOf = (goals, kind) => goals.findIndex((g) => g.kind === kind);
  const AFFORD_LINES = [0.3, 0.4];                                 // 教學假設：負擔率參考線，待資料來源
  // 利率方案：一般＝央行五大銀行 115/10；新青安 3.0＝補貼 2 碼後前 3 年利率（財政部 2026-07-16 新聞稿，第 4 年起逐年回升）
  const RATE_PLANS = [
    { id: "bank", rate: 2.31, label: "一般房貸 2.31%（央行五大銀行，115 年 10 月）" },
    { id: "youth", rate: 1.775, label: "新青安 3.0：前 3 年 1.775%" }
  ];
  const YOUTH_LOAN_CAP = 10000000;                                  // 新青安一般額度（新婚 1,200 萬、育兒 1,500 萬）
  const YOUTH_PRICE_CAP = { "臺北市": 35000000, "新北市": 25000000, "新竹縣": 25000000, "新竹市": 25000000 }; // 其他縣市 2,000 萬
  // 縣市每坪均價（萬元／坪，實價雷達依內政部實價登錄整理，2026 Q2，非中位數）＋官方房貸負擔率（內政部 115Q2，中位數家庭）
  const COUNTY_DATA = [
    ["臺北市", 86.4, 66.50], ["新北市", 48.5, 55.81], ["新竹市", 39.7, 39.32], ["新竹縣", 38.6, 42.63], ["臺中市", 32.3, 51.14],
    ["桃園市", 30.3, 37.96], ["高雄市", 28.6, 41.66], ["臺南市", 26.0, 38.38], ["宜蘭縣", 23.8, 32.94], ["金門縣", 23.6, 36.99],
    ["彰化縣", 22.6, 38.13], ["苗栗縣", 22.5, 35.15], ["嘉義市", 22.4, 33.36], ["基隆市", 22.0, 25.90], ["嘉義縣", 21.8, 30.24],
    ["花蓮縣", 21.5, 37.19], ["南投縣", 20.6, 36.73], ["臺東縣", 20.6, 36.65], ["屏東縣", 19.4, 31.75], ["雲林縣", 19.1, 32.27],
    ["澎湖縣", 15.6, 35.07]
  ].map(([name, unit, burden]) => ({ name, unit, burden }));
  const countyOf = (name) => COUNTY_DATA.find((c) => c.name === name) || null;
  // 學齡前育兒每月花費（每個孩子、未扣政府補助）：依 PTT、Dcard 家長分享歸納的三檔，教學假設，不是統計
  const CHILD_TIERS = [
    { label: "省：自己或長輩免費帶、公幼／非營利", m02: 10000, m35: 8000 },
    { label: "一般：付費托育、準公共或一般私幼", m02: 25000, m35: 18000 },
    { label: "寬鬆：私托或保母、私立幼兒園加才藝", m02: 40000, m35: 30000 }
  ];
  const CHILD_GOAL_NAME = "學齡前育兒準備金（0–5 歲）";
  /** 學齡前（0–2 歲 36 個月＋3–5 歲 36 個月）總花費，今日物價 */
  const childCost = (tier) => { const t = CHILD_TIERS[tier] || CHILD_TIERS[1]; return { m02: t.m02, m35: t.m35, total: t.m02 * 36 + t.m35 * 36 }; };

  const DEFAULTS = {
    income: 58000, otherIncome: 4000,
    food: 10000, fixed: 16000, medical: 2500, flexible: 8000, debtPay: 5000,
    annualReturn: 4,   // 目標成本成長率不再是獨立欄位，跟著通膨（inflation）走（§8.1，2026-12-10 決策）
    goals: [
      { name: "購屋頭期款", cost: 2400000, years: 8, assigned: 300000, kind: "house" },
      { name: "子女教育金", cost: 1000000, years: 20, assigned: 0, kind: "edu" },
      { name: "退休準備（勞保勞退以外）", cost: 5000000, years: 30, assigned: 0, kind: "retire" }
    ],
    a_cash: 450000, a_stock: 300000, a_bond: 0, a_gold: 0, a_reit: 0, a_re: 0, a_other: 0,
    l_mortgage: 0, l_student: 0, l_credit: 150000, l_card: 0, l_other: 0,
    efMonths: EF_MONTHS_DEFAULT, efBuffer: 20000, efIncludeDebt: EF_INCLUDE_DEBT_DEFAULT,
    answers: { c1: 2, c2: 2, c5: 3, w1: 2, w2: 1, w3: 2, w4: 2 },
    pick: null,
    shocks: { stock: -30, bond: -5, gold: 10, reit: -35, cash: 0 },
    age: 30, inflation: PROJ_DEFAULTS.inflation, projContribution: null,   // null＝每月投入跟隨自由現金流
    housing: { price: HOUSING_DEFAULTS.price, downPct: HOUSING_DEFAULTS.downPct, rate: HOUSING_DEFAULTS.rate, years: HOUSING_DEFAULTS.years,
      county: HOUSING_DEFAULTS.county, ping: HOUSING_DEFAULTS.ping },
    child: { tier: 1, years: 3 },   // 學齡前育兒估算：花費程度（CHILD_TIERS 索引）、預計幾年後有小孩
    gender: "x",                    // 只用來挑遊戲預設年齡，不進入任何金額計算（§8.1）
    journey: JSON.parse(JSON.stringify(JOURNEY_DEFAULTS))
  };
  const STORE_KEY = "aal-mvp-v2"; // v2：鎖定 25–40 歲上班族後的新預設
  const clone = (o) => JSON.parse(JSON.stringify(o));

  // 狀態驗證（審查 H-1／H-2）：數值欄位的合理範圍，與輸入欄位的 min／max 一致
  const MONEY = [0, 1e12];
  const RANGES = {
    income: MONEY, otherIncome: MONEY, food: MONEY, fixed: MONEY, medical: MONEY, flexible: MONEY, debtPay: MONEY,
    annualReturn: [0, 15],
    a_cash: MONEY, a_stock: MONEY, a_bond: MONEY, a_gold: MONEY, a_reit: MONEY, a_re: MONEY, a_other: MONEY,
    l_mortgage: MONEY, l_student: MONEY, l_credit: MONEY, l_card: MONEY, l_other: MONEY,
    efMonths: [3, 12], efBuffer: MONEY, age: [18, 70], inflation: [0, 6]
  };
  const GOAL_RANGES = { cost: MONEY, years: [0, 50], assigned: MONEY };
  const HOUSE_RANGES = { price: MONEY, downPct: [0, 100], rate: [0, 10], years: [1, 40], ping: [1, 300] };
  const CHILD_YEARS_RANGE = [0, 20];
  const SHOCK_RANGE = [-60, 40];
  /** 轉成有限數字並夾在範圍內；無法解析時用 fallback */
  const clampNum = (v, range, fallback) => {
    const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;   // 物件等型別一律不解析（避免 toString 被竄改而拋錯）
    if (!isFinite(n)) return fallback;
    return Math.min(range[1], Math.max(range[0], n));
  };
  const isObj = (o) => o != null && typeof o === "object" && !Array.isArray(o);
  /** 把任意（舊版、不完整、被竄改的）狀態整理成合法狀態；合法狀態原樣保留。純函式，不修改輸入。 */
  function normalize(raw) {
    const r = isObj(raw) ? raw : {};
    const out = clone(DEFAULTS);
    Object.keys(RANGES).forEach((k) => { out[k] = clampNum(r[k], RANGES[k], DEFAULTS[k]); });
    out.efIncludeDebt = typeof r.efIncludeDebt === "boolean" ? r.efIncludeDebt : DEFAULTS.efIncludeDebt;
    if (Array.isArray(r.goals)) {
      out.goals = r.goals.filter(isObj).map((g) => {
        const o = { name: typeof g.name === "string" ? g.name : typeof g.name === "number" ? String(g.name) : "" };
        Object.keys(GOAL_RANGES).forEach((k) => { o[k] = clampNum(g[k], GOAL_RANGES[k], 0); });
        o.kind = GOAL_KINDS.includes(g.kind) ? g.kind : kindFromName(o.name);   // 舊存檔或不合法的 kind：依名稱推斷一次
        if (GOAL_SRCS.includes(g.src)) o.src = g.src;                            // 只接受四個關卡代號，其他值刪掉（§8.6）
        return o;
      });
    }
    const a = isObj(r.answers) ? r.answers : {};
    Object.keys(DEFAULTS.answers).forEach((k) => { out.answers[k] = Math.round(clampNum(a[k], [0, 4], DEFAULTS.answers[k])); });
    const p = r.pick == null ? null : clampNum(r.pick, [0, 4], null);
    out.pick = p == null ? null : Math.round(p);
    const sh = isObj(r.shocks) ? r.shocks : {};
    Object.keys(DEFAULTS.shocks).forEach((k) => { out.shocks[k] = clampNum(sh[k], SHOCK_RANGE, DEFAULTS.shocks[k]); });
    out.projContribution = r.projContribution == null ? null : clampNum(r.projContribution, MONEY, null);
    const h = isObj(r.housing) ? r.housing : {};
    Object.keys(HOUSE_RANGES).forEach((k) => { out.housing[k] = clampNum(h[k], HOUSE_RANGES[k], DEFAULTS.housing[k]); });
    out.housing.county = typeof h.county === "string" && countyOf(h.county) ? h.county : "";   // 不在清單中的縣市一律視為自訂
    const c = isObj(r.child) ? r.child : {};
    out.child = { tier: Math.round(clampNum(c.tier, [0, CHILD_TIERS.length - 1], DEFAULTS.child.tier)), years: Math.round(clampNum(c.years, CHILD_YEARS_RANGE, DEFAULTS.child.years)) };
    out.gender = GENDERS.includes(r.gender) ? r.gender : DEFAULTS.gender;
    out.journey = normalizeJourney(r.journey);
    return out;
  }

  // 人生旅程狀態驗證（§8.2、8.4、8.5、8.6）：不合法的值改回預設
  function normalizeJourney(raw) {
    const j = isObj(raw) ? raw : {};
    const out = JSON.parse(JSON.stringify(JOURNEY_DEFAULTS));
    const pick = (v, list) => (list.includes(v) ? v : null);
    const intOrNull = (v, range) => { const n = clampNum(v, range, null); return n == null ? null : Math.round(n); };
    out.marry = pick(j.marry, ["yes", "no", "done"]);
    out.child = pick(j.child, ["yes", "no", "done"]);
    out.house = pick(j.house, ["buy", "rent", "own"]);
    out.marryAge = out.marry === "yes" ? intOrNull(j.marryAge, [18, 70]) : null;   // 只有「打算結婚」才有預計年齡（B5）
    out.childAge = intOrNull(j.childAge, [18, 70]);
    out.houseAge = intOrNull(j.houseAge, [18, 70]);
    out.retireAge = intOrNull(j.retireAge, [19, 70]);
    out.childNow = out.child === "done" ? intOrNull(j.childNow, [0, 30]) : null;   // 只有「已經有孩子」才可以有值（§8.4）
    const seed = typeof j.seed === "number" && isFinite(j.seed) ? Math.floor(Math.abs(j.seed)) % 4294967296 : 0;
    out.seed = seed;
    const ec = typeof j.eventCount === "number" && Number.isInteger(j.eventCount) && j.eventCount >= 1 && j.eventCount <= 3 ? j.eventCount : 2;
    out.eventCount = ec;
    out.events = Array.isArray(j.events) ? j.events.filter((e) => isObj(e) && EVENT_IDS.includes(e.id)).slice(0, 3).map((e) => ({
      id: e.id, age: intOrNull(e.age, [18, 100]), choice: typeof e.choice === "string" ? e.choice.slice(0, 20) : null,
      ok: typeof e.ok === "boolean" ? e.ok : null, applied: e.applied === true
    })) : [];
    // 上一局（§8.6）：只存主欄位，不含 journey，避免一層層巢狀
    // 上一局：保留當時的旅程選擇（回到上一局要用），但其中的 prev 一律清空，不會一層層巢狀
    if (isObj(j.prev)) { const pj = isObj(j.prev.journey) ? Object.assign({}, j.prev.journey, { prev: null }) : null; out.prev = normalize(Object.assign({}, j.prev, { journey: pj })); }
    out.step = j.step === "skipped" ? "skipped" : Math.round(clampNum(j.step, [0, JOURNEY_LAST_STEP], 0));
    out.answered = Array.isArray(j.answered) ? GAME_KEYS.filter((k) => j.answered.includes(k)) : [];   // 只留合法代號、去重、固定順序
    return out;
  }

  /* ---- 3D 人生旅程：主問題與正式資料的對應（純函式，測試用；寫目標的部分在旅程區段） ---- */
  const ESS_PARTS = ["food", "fixed", "medical"];   // 必要開銷＝伙食＋固定成本＋醫藥（劉玉皙老師口徑，與預備金計算一致）
  /** 必要開銷總額依範例比例（10,000：16,000：2,500）拆成三項，三項加總恰好等於總額 */
  function splitEssential(total) {
    const t = Math.max(0, Math.round(total)), base = ESS_PARTS.reduce((a, k) => a + DEFAULTS[k], 0), out = {};
    let left = t;
    ESS_PARTS.forEach((k, i) => { out[k] = i === ESS_PARTS.length - 1 ? left : Math.round(t * DEFAULTS[k] / base); left -= out[k]; });
    return out;
  }
  /** 從狀態讀出 10 個主問題目前的值 */
  function gameValues(s) {
    const J = s.journey;
    return { income: s.income, cash: s.a_cash, essential: ESS_PARTS.reduce((a, k) => a + s[k], 0), flexible: s.flexible, efMonths: s.efMonths,
      marry: J.marry, child: J.child, house: J.house, w1: s.answers.w1, retireAge: J.retireAge };
  }
  /** 各主問題的範例值（「先用範例」）；退休年齡依性別取勞保平均請領年齡 */
  function gameDefaults(gender) {
    const d = DEFAULTS;
    return { income: d.income, cash: d.a_cash, essential: ESS_PARTS.reduce((a, k) => a + d[k], 0), flexible: d.flexible, efMonths: d.efMonths,
      marry: "yes", child: "yes", house: "buy", w1: d.answers.w1, retireAge: lifeDefaults(gender).retire };
  }
  /** 把數字、問卷類的主問題寫進狀態 s（就地修改）；不合法的值不寫入，回傳是否寫入。結婚、孩子、買房、退休由旅程區段處理目標。 */
  function gameApplyBasic(s, key, v) {
    const n = typeof v === "number" && isFinite(v) ? v : NaN;
    if (key === "income") { if (!(n >= 0)) return false; s.income = Math.round(n); }
    else if (key === "cash") { if (!(n >= 0)) return false; s.a_cash = Math.round(n); }
    else if (key === "essential") { if (!(n >= 0)) return false; Object.assign(s, splitEssential(n)); }
    else if (key === "flexible") { if (!(n >= 0)) return false; s.flexible = Math.round(n); }
    else if (key === "efMonths") { if (!(n >= RANGES.efMonths[0] && n <= RANGES.efMonths[1])) return false; s.efMonths = Math.round(n); }
    else if (key === "w1") { if (!(Number.isInteger(n) && n >= 0 && n <= 4)) return false; s.answers.w1 = n; s.pick = null; }
    else return false;
    return true;
  }
  /** 記下答過的主問題（固定順序、不重複） */
  function gameMark(s, key) { if (GAME_KEYS.includes(key) && !s.journey.answered.includes(key)) s.journey.answered = GAME_KEYS.filter((k) => k === key || s.journey.answered.includes(k)); }

  let S = clone(DEFAULTS);
  try { localStorage.removeItem("aal-mvp-v1"); } catch (e) {}   // 舊版存檔不再使用，避免財務資料殘留（審查 L-3）
  try { const s = JSON.parse(localStorage.getItem(STORE_KEY) || "null"); if (s) S = normalize(s); }
  catch (e) { try { localStorage.setItem(STORE_KEY + "-bad", localStorage.getItem(STORE_KEY)); } catch (e2) {} }   // 存檔讀不出來：先備份，免得下次存檔直接蓋掉
  const save = () => { try { localStorage.setItem(STORE_KEY, JSON.stringify(S)); } catch (e) {} };

  /* ---------- 問卷 ---------- */
  const CAP_QS = [
    { id: "c1", q: "這筆投資最早什麼時候需要動用？", o: ["1 年內", "1–3 年", "3–7 年", "7–15 年", "15 年以上"] },
    { id: "c2", q: "你的收入穩定度？", o: ["約聘、試用期或待業", "業務或獎金占比高", "一般受雇", "同公司穩定多年", "公教或極穩定"] },
    { id: "c3", auto: true, q: "緊急預備金準備程度（依步驟 2 自動計算）" },
    { id: "c4", auto: true, q: "每月債務負擔占收入比（依步驟 1 自動計算）" },
    { id: "c5", q: "家庭負擔？", o: ["有子女且家中只有你有收入", "有子女、雙薪", "需奉養父母", "偶爾貼補家用", "只有自己"] }
  ];
  const WILL_QS = [
    { id: "w1", q: "如果定期定額的部位一年內跌了 20%，你會？", o: ["全部賣掉", "賣掉一部分", "停扣觀望", "照常扣款", "加碼扣款"] },
    { id: "w2", q: "你的投資經驗？", o: ["只有存款", "只有儲蓄險", "定期定額 ETF 未滿 1 年", "定期定額或買股 1–3 年", "3 年以上且經歷過大跌"] },
    { id: "w3", q: "一年內最多能接受虧損多少？", o: ACCEPT_LOSS.map((x) => x + "%") },
    { id: "w4", q: "你比較在意？", o: ["頭期款不能少", "穩定配息", "兩者平衡", "退休金長期成長", "長期最大成長"] }
  ];

  /* ---------- 工具 ---------- */
  const $ = (id) => document.getElementById(id);
  const fmt = (v) => (v == null || !isFinite(v)) ? "—" : "NT$" + Math.round(v).toLocaleString("zh-TW");
  const fmtW = (v) => { if (v == null || !isFinite(v)) return "—"; const a = Math.abs(v); const s = v < 0 ? "−" : ""; return a >= 10000 ? s + (a / 10000).toLocaleString("zh-TW", { maximumFractionDigits: 1 }) + " 萬" : s + Math.round(a).toLocaleString("zh-TW"); };
  const pct = (v, d = 0) => (v == null || !isFinite(v)) ? "—" : (v * 100).toFixed(d) + "%";
  const num = (v) => { const n = parseFloat(v); return isFinite(n) ? n : 0; };
  const css = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const badge = (cls, text) => `<span class="badge ${cls}">${text}</span>`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  // 分數無法計算（NaN）時回傳最保守的 0，不可落到 4（審查 H-1）
  const levelOf = (s) => !isFinite(s) ? 0 : s < 20 ? 0 : s < 40 ? 1 : s < 60 ? 2 : s < 80 ? 3 : 4;

  /* ---------- 計算節點 N1–N10（依 wiki 口徑；純函式：只讀傳入的狀態 s，不碰畫面） ---------- */
  const monthlyRate = (annualPct) => Math.pow(1 + annualPct / 100, 1 / 12) - 1;   // r_m = (1+r)^(1/12) − 1

  // N1 現金流：FCF = Y − E − DS；SR = FCF / Y（收入為 0 回傳 null）
  function n1CashFlow(s) {
    const Y = s.income + s.otherIncome;
    const essential3 = s.food + s.fixed + s.medical;
    const E = essential3 + s.flexible;
    const FCF = Y - E - s.debtPay;
    const SR = Y > 0 ? FCF / Y : null;
    return { Y, essential3, E, FCF, SR };
  }

  // N2 資產負債表：NW = 總資產 − 總負債；金融資產 = 現金＋股＋債＋金＋REITs
  function n2Balance(s) {
    const assetsTotal = s.a_cash + s.a_stock + s.a_bond + s.a_gold + s.a_reit + s.a_re + s.a_other;
    const liabTotal = s.l_mortgage + s.l_student + s.l_credit + s.l_card + s.l_other;
    const NW = assetsTotal - liabTotal;
    const financial = s.a_cash + s.a_stock + s.a_bond + s.a_gold + s.a_reit;
    return { assetsTotal, liabTotal, NW, financial };
  }

  // N3 目標：G_T = G0(1+πg)^T；c = (G_T − P(1+r_m)^n)·r_m / ((1+r_m)^n − 1)，c ≥ 0
  function n3Goals(s) {
    const rm = monthlyRate(s.annualReturn);
    const goals = s.goals.map((g) => {
      const T = Math.max(0, g.years), n = Math.round(T * 12);
      const GT = g.cost * Math.pow(1 + s.inflation / 100, T);   // πg＝通膨（§8.1：目標成本成長率跟著通膨）
      const fvP = g.assigned * Math.pow(1 + rm, n);
      let c;
      if (n === 0) c = Math.max(0, GT - g.assigned);
      else if (rm === 0) c = Math.max(0, (GT - g.assigned) / n);
      else c = Math.max(0, (GT - fvP) * rm / (Math.pow(1 + rm, n) - 1));
      return Object.assign({}, g, { GT, fvP, gap: GT - fvP, c, n });
    });
    const totalC = goals.reduce((a, g) => a + g.c, 0);
    const assigned = s.goals.reduce((a, g) => a + g.assigned, 0);
    return { rm, goals, totalC, assigned };
  }

  // N4 緊急預備金：EF* = m·E_essential + U；可動用 = max(0, 現金 − 已分配)
  function n4EmergencyFund(s, n1, n3) {
    const essentialEF = n1.essential3 + (s.efIncludeDebt ? s.debtPay : 0);
    const Lavail = Math.max(0, s.a_cash - n3.assigned);
    const EFt = s.efMonths * essentialEF + s.efBuffer;
    const efGap = Math.max(0, EFt - Lavail);
    const coverMonths = essentialEF > 0 ? Lavail / essentialEF : null;
    const efRatio = EFt > 0 ? Lavail / EFt : 1;
    return { essentialEF, Lavail, EFt, efGap, coverMonths, efRatio };
  }

  // N5 風險承受能力：c1、c2、c5 問卷＋c3（預備金）、c4（債務負擔）自動計算，加總 ÷20×100
  function n5Capacity(s, n1, n4) {
    const a = s.answers;
    const r = n4.efRatio;
    const c3 = r >= 1 ? 4 : r >= .75 ? 3 : r >= .5 ? 2 : r >= .25 ? 1 : 0;
    const dti = n1.Y > 0 ? s.debtPay / n1.Y : 1;
    const c4 = dti < .1 ? 4 : dti < .2 ? 3 : dti < .3 ? 2 : dti < .4 ? 1 : 0;
    const capItems = [a.c1, a.c2, c3, c4, a.c5];
    const cap = capItems.reduce((x, y) => x + y, 0) / 20 * 100;
    return { c3, dti, c4, capItems, cap };
  }

  // N6 風險承受意願：w1–w4 加總 ÷16×100
  function n6Willingness(s) {
    const a = s.answers;
    const willItems = [a.w1, a.w2, a.w3, a.w4];
    const will = willItems.reduce((x, y) => x + y, 0) / 16 * 100;
    return { willItems, will };
  }

  // W3 上限（審查 C-1，決策 D-A）：以「預設衝擊情境」計算，衝擊損益不超過可接受虧損的最高等級；
  // 沒有任何範例組合符合時回傳 −1。用預設衝擊而非使用者拖動的滑桿，推薦才不會隨滑桿跳動。
  function w3MaxLevel(w3) {
    const limit = -ACCEPT_LOSS[w3] / 100;
    let best = -1;
    MODELS.forEach((m, i) => {
      const loss = ASSETS.reduce((t, k) => t + m.w[k.key] / 100 * DEFAULTS.shocks[k.key] / 100, 0);
      if (loss >= limit - 1e-12) best = i;
    });
    return best;
  }

  // N7 風險等級：能力、意願各分 5 級，再加上 W3 可接受虧損上限，三者取最低；使用者手動選級時以選擇為準
  function n7Level(s, n5, n6) {
    const capL = levelOf(n5.cap), willL = levelOf(n6.will);
    const w3L = w3MaxLevel(s.answers.w3);
    const w3NoFit = w3L < 0;                       // 沒有範例組合能符合 → 退回最保守並提示
    const rec = Math.min(capL, willL, Math.max(0, w3L));
    const level = s.pick == null ? rec : s.pick;
    return { capL, willL, w3L, w3NoFit, rec, level };
  }

  // N8 可投資金額（審查 H-4，決策 D-B）：max(0, 金融資產 − 已分配 − 實際已備妥的預備金)
  // 實際已備妥＝min(可動用現金, EF*)；預備金缺口不從現有投資扣，而是由每月自由現金流補（N10c）
  const efHeld = (n4) => Math.min(n4.Lavail, n4.EFt);
  function n8Investable(n2, n3, n4) {
    return { investable: Math.max(0, n2.financial - n3.assigned - efHeld(n4)) };
  }

  // N9 建議配置：對應五檔教學範例組合，金額 = 可投資 × 權重
  function n9Allocation(n7, n8) {
    const model = MODELS[n7.level];
    const amounts = {};
    ASSETS.forEach((k) => { amounts[k.key] = n8.investable * model.w[k.key] / 100; });
    return { model, amounts };
  }

  // N10a 市場衝擊：損益 = Σ 權重 × 衝擊
  function n10aShock(s) {
    const lossOf = (w) => ASSETS.reduce((t, k) => t + w[k.key] / 100 * s.shocks[k.key] / 100, 0);
    return { lossOf, losses: MODELS.map((m) => lossOf(m.w)) };
  }

  // 6.2 年齡時間軸：到期年齡＝目前年齡＋T
  function ageTimeline(s, n3) {
    return n3.goals.map((g, i) => ({ i, name: g.name, dueAge: s.age + Math.max(0, g.years), GT: g.GT }));
  }

  // N10c 目標資金分配（6.3）：先補預備金（缺口 ÷ 12 個月），剩下的依目標順序分，每個目標最多拿自己的 c
  function n10cGoalFunding(n1, n3, n4) {
    const fcf = Math.max(0, n1.FCF);
    const efMonthly = Math.min(fcf, n4.efGap / EF_FILL_MONTHS);
    let rest = fcf - efMonthly;
    const items = n3.goals.map((g) => {
      const give = Math.min(rest, g.c);
      rest -= give;
      return { name: g.name, need: g.c, give, rate: g.c > 0 ? give / g.c : null };   // c＝0：不需再存，達成率顯示「已足」
    });
    return { fcf, noCash: n1.FCF <= 0, efMonthly, items, unallocated: rest };
  }

  // N10b 資產累積預測（6.4）：B_{t+1} = B_t(1+r_m) + 每月投入；目標到期當月扣 G_T；扣到負數時記為不足並以 0 繼續
  function n10bProjection(s, n1, n2, n3, n4, annualPct = s.annualReturn, n10c = null) {
    const rm = monthlyRate(annualPct);
    const infl = s.inflation / 100;
    const contribution = s.projContribution == null ? Math.max(0, n1.FCF) : Math.max(0, s.projContribution);
    // 起始＝金融資產扣掉實際已備妥的預備金（與 N8 同口徑，決策 D-B）
    const start = Math.max(0, n2.financial - efHeld(n4));
    // 預備金缺口由每月現金補（N10c）：每月先撥 efMonthly（不超過當月投入、也不超過剩餘缺口），那部分不進投資。
    // 自訂每月投入時同樣先補預備金，所以「自訂＝自由現金流」與「跟隨自由現金流」結果相同（審查 review2 B1、R1）
    const efMonthly = n10c ? n10c.efMonthly : 0;
    let efLeft = efMonthly > 0 ? n4.efGap : 0, efFillMonths = 0, efDeducted = 0;
    const efTake = (m) => {
      if (efLeft <= 0.005) return 0;   // 浮點誤差容忍：剩不到半毛視為補足
      const d = Math.min(efMonthly, efLeft, contribution);
      efLeft -= d; efDeducted += m <= months ? d : 0; if (d > 0) efFillMonths = m;
      return d;
    };
    const lastYear = n3.goals.reduce((a, g) => Math.max(a, Math.max(0, g.years)), 0);
    const years = n3.goals.length ? Math.max(1, Math.ceil(lastYear)) : PROJ_DEFAULTS.minYears;
    const months = years * 12;
    const due = {};
    n3.goals.forEach((g, i) => { (due[g.n] = due[g.n] || []).push(i); });
    const realOf = (v, m) => v / Math.pow(1 + infl, m / 12);
    const points = [], events = [];
    let B = start;
    const pay = (m) => {
      (due[m] || []).forEach((i) => {
        const g = n3.goals[i], before = B;
        B -= g.GT;
        const shortfall = B < 0 ? -B : 0;
        if (B < 0) B = 0;
        events.push({ i, name: g.name, month: m, year: m / 12, before, after: B, GT: g.GT, shortfall });
        points.push({ x: m / 12, nominal: B, real: realOf(B, m), short: shortfall > 0 });
      });
    };
    points.push({ x: 0, nominal: B, real: B, short: false });
    pay(0);
    for (let m = 1; m <= months; m++) {
      B = B * (1 + rm) + contribution - efTake(m);
      points.push({ x: m / 12, nominal: B, real: realOf(B, m), short: false });
      pay(m);
    }
    return { start, contribution, efMonthly, efFillMonths, efDeducted, years, months, rm, points, events, final: B, finalReal: realOf(B, months) };
  }

  // N10d 買房負擔（6.5）：月付 = L·i / (1 − (1+i)^−n)，i = 年利率 / 12；負擔率 = 月付 ÷ Y
  function houseGoalIndex(goals) { return goalIndexOf(goals, "house"); }
  function n10dHousing(s, n1, n3, n10c) {
    const h = s.housing;
    const price = Math.max(0, h.price), downPct = Math.min(100, Math.max(0, h.downPct));
    const down = price * downPct / 100;
    const loan = price - down;
    const n = Math.max(1, Math.round(h.years)) * 12;
    const i = Math.max(0, h.rate) / 100 / 12;
    // 1 − (1+i)^−n 改用 −expm1(−n·log1p(i)) 計算：利率極接近 0 時 Math.pow 會捨入成 1、分母變 0，這個寫法仍精確
    const payment = loan <= 0 ? 0 : i === 0 ? loan / n : loan * i / -Math.expm1(-n * Math.log1p(i));
    const ratio = n1.Y > 0 ? payment / n1.Y : null;
    const gi = houseGoalIndex(s.goals);
    const assigned = gi >= 0 ? s.goals[gi].assigned : 0;
    const monthly = gi >= 0 ? n10c.items[gi].give : 0;
    const progress = down > 0 ? Math.min(1, assigned / down) : 1;
    // 以目前已指派金額＋6.3 分到的每月金額、月報酬 r_m 複利，模擬幾個月可存到頭期款（上限 50 年）
    let monthsToDown = null, B = assigned;
    if (B >= down) monthsToDown = 0;
    else if (monthly > 0) for (let m = 1; m <= 600; m++) { B = B * (1 + n3.rm) + monthly; if (B >= down) { monthsToDown = m; break; } }
    return { price, downPct, down, loan, n, i, payment, ratio, goalIndex: gi, assigned, monthly, progress, monthsToDown };
  }

  // 彙整：依 DAG 順序呼叫各節點，回傳所有結果（N1–N10a 欄位名稱與拆分前相同）
  function compute(s = S) {
    s = normalize(s);   // 防線：任何狀態進來都先整理，計算結果保證有限（合法狀態不受影響）
    const N1 = n1CashFlow(s), N2 = n2Balance(s), N3 = n3Goals(s);
    const N4 = n4EmergencyFund(s, N1, N3);
    const N5 = n5Capacity(s, N1, N4), N6 = n6Willingness(s), N7 = n7Level(s, N5, N6);
    const N8 = n8Investable(N2, N3, N4), N9 = n9Allocation(N7, N8), N10a = n10aShock(s);
    const funding = n10cGoalFunding(N1, N3, N4);
    const proj = n10bProjection(s, N1, N2, N3, N4, s.annualReturn, funding);
    const projHi = n10bProjection(s, N1, N2, N3, N4, s.annualReturn + PROJ_BAND, funding);
    const projLo = n10bProjection(s, N1, N2, N3, N4, s.annualReturn - PROJ_BAND, funding);
    const house = n10dHousing(s, N1, N3, funding);
    return Object.assign({}, N1, N2, N3, N4, N5, N6, N7, N8, N9, N10a,
      { timeline: ageTimeline(s, N3), funding, proj, projHi, projLo, house });
  }

  /* ---------- 圖表 ---------- */
  const charts = {};
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function chartDefaults() {
    Chart.defaults.font.family = css("--font-body");
    Chart.defaults.color = css("--muted");
    Chart.defaults.borderColor = css("--line");
    // 用合併而非整個取代：取代會讓 Chart.js 讀不到 animation 的 type 等預設鍵，顏色動畫找不到內插函式而丟出「this._fn is not a function」
    if (reduce) Chart.defaults.animation = false;
    else Object.assign(Chart.defaults.animation, { duration: 700, easing: "easeOutQuart" });
    Chart.defaults.font.size = 12;
    Chart.defaults.plugins.legend.labels.boxWidth = 8;
    Chart.defaults.plugins.legend.labels.boxHeight = 8;
    Chart.defaults.plugins.legend.labels.usePointStyle = true;   // Design System v1：圖例用小圓點
    Chart.defaults.plugins.legend.labels.padding = 14;
    // 提示框：深墨綠底、數字等寬字（顏色讀 CSS 變數，深淺色一致）
    Object.assign(Chart.defaults.plugins.tooltip, { backgroundColor: css("--brand") + "E6", titleColor: css("--brand-ink"), bodyColor: css("--brand-ink"),
      borderColor: css("--brand-line"), borderWidth: 1, cornerRadius: 8, padding: 10, boxPadding: 4, usePointStyle: true,
      bodyFont: { family: css("--font-num") }, titleFont: { family: css("--font-body"), weight: "600" } });
    Chart.defaults.plugins.tooltip.callbacks.label = function (ctx) {
      const v = ctx.parsed && typeof ctx.parsed === "object" ? (ctx.chart.config.type === "bar" && ctx.chart.options.indexAxis === "y" ? ctx.parsed.x : ctx.parsed.y) : ctx.parsed;
      return " " + (ctx.dataset.label || ctx.label) + "：" + (ctx.chart.$pct ? Number(v).toFixed(1) + "%" : fmt(v));
    };
  }
  const moneyTick = (v) => fmtW(v);

  function initCharts() {
    chartDefaults();
    const grid = { color: css("--line") };
    charts.cf = new Chart($("cfChart"), {
      type: "bar",
      data: { labels: ["收入", "去向"], datasets: [] },
      options: { indexAxis: "y", maintainAspectRatio: false, responsive: true,
        scales: { x: { stacked: true, ticks: { callback: moneyTick }, grid }, y: { stacked: true, grid: { display: false } } },
        plugins: { legend: { position: "bottom" } } }
    });
    charts.goal = new Chart($("goalChart"), {
      type: "bar", data: { labels: [], datasets: [] },
      options: { maintainAspectRatio: false, responsive: true,
        scales: { y: { beginAtZero: true, ticks: { callback: moneyTick }, grid }, x: { grid: { display: false } } },
        plugins: { legend: { position: "bottom" } } }
    });
    // 6.3 每月可存的錢怎麼分：單條水平堆疊長條
    charts.fund = new Chart($("fundChart"), {
      type: "bar", data: { labels: ["每月可存"], datasets: [] },
      options: { indexAxis: "y", maintainAspectRatio: false, responsive: true,
        scales: { x: { stacked: true, min: 0, ticks: { callback: moneyTick }, grid }, y: { stacked: true, display: false } },
        plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { label: (c) => " " + c.dataset.label + "：" + fmt(c.parsed.x) + (c.dataset.$rate != null ? "（達成率 " + pct(c.dataset.$rate) + "）" : "") } } } }
    });
    // 6.2 人生目標時間軸：x 軸為年齡，直條＝到期金額，同一年堆疊；直條上方標目標名稱
    const flagLabels = { id: "flagLabels", afterDatasetsDraw(chart) {
      const { ctx } = chart; ctx.save(); ctx.font = "12px " + css("--font-body"); ctx.fillStyle = css("--ink"); ctx.textAlign = "center";
      const tops = {};
      chart.data.datasets.forEach((d, di) => { const meta = chart.getDatasetMeta(di); if (meta.hidden) return;
        meta.data.forEach((el) => { const k = Math.round(el.x); tops[k] = Math.min(tops[k] == null ? Infinity : tops[k], el.y); (tops["n" + k] = tops["n" + k] || []).push(d.label); }); });
      Object.keys(tops).filter((k) => k[0] !== "n").forEach((k) => ctx.fillText("⚑ " + tops["n" + k].join("、"), +k, tops[k] - 6));
      ctx.restore(); } };
    charts.age = new Chart($("ageChart"), {
      type: "bar", data: { datasets: [] }, plugins: [flagLabels],
      options: { maintainAspectRatio: false, responsive: true, layout: { padding: { top: 22 } },
        scales: { x: { type: "linear", stacked: true, title: { display: true, text: "年齡" }, ticks: { stepSize: 5, precision: 0 }, grid },
          y: { stacked: true, beginAtZero: true, ticks: { callback: moneyTick }, grid } },
        datasets: { bar: { barThickness: 18 } },
        onClick: (e, els) => { if (!els.length) return; const ds = charts.age.data.datasets[els[0].datasetIndex];
          const row = document.querySelector(`.goal[data-i="${ds.$i}"]`); if (row) { row.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" }); const inp = $("g_cost_" + ds.$i); if (inp) inp.focus({ preventScroll: true }); } },
        plugins: { legend: { display: false }, tooltip: { callbacks: {
          title: () => "", label: (c) => { const r = c.raw; return " " + S.age + " 歲 → " + r.x + " 歲：" + c.dataset.label + " " + fmtW(r.y); },
          afterLabel: (c) => { const g = S.goals[c.dataset.$i]; return g ? " G_T＝" + fmtW(g.cost) + "×(1＋" + S.inflation + "%)^" + g.years : ""; } } } } }
    });
    charts.asset = new Chart($("assetChart"), {
      type: "doughnut", data: { labels: [], datasets: [{ data: [], backgroundColor: [], borderColor: css("--surface"), borderWidth: 2 }] },
      options: { maintainAspectRatio: false, responsive: true, cutout: "62%", plugins: { legend: { position: "bottom" } } }
    });
    charts.bs = new Chart($("bsChart"), {
      type: "bar", data: { labels: ["總資產", "總負債", "淨資產"], datasets: [{ label: "金額", data: [], backgroundColor: [], borderRadius: 6 }] },
      options: { maintainAspectRatio: false, responsive: true,
        scales: { y: { ticks: { callback: moneyTick }, grid }, x: { grid: { display: false } } }, plugins: { legend: { display: false } } }
    });
    charts.riskBar = new Chart($("riskBar"), {
      type: "bar", data: { labels: ["承受能力", "承受意願"], datasets: [{ label: "分數", data: [], backgroundColor: [], borderRadius: 6 }] },
      options: { indexAxis: "y", maintainAspectRatio: false, responsive: true,
        scales: { x: { min: 0, max: 100, ticks: { stepSize: 20 }, grid }, y: { grid: { display: false } } },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => " " + c.parsed.x.toFixed(0) + " 分" } } } }
    });
    charts.radar = new Chart($("riskRadar"), {
      type: "radar",
      data: { labels: ["動用時間", "收入穩定", "預備金", "債務負擔", "扶養負擔", "跌時反應", "投資經驗", "可承受虧損", "投資目的"], datasets: [] },
      options: { maintainAspectRatio: false, responsive: true,
        scales: { r: { min: 0, max: 4, ticks: { stepSize: 1, display: false }, grid, angleLines: grid, pointLabels: { color: css("--ink"), font: { size: 12 } } } },
        plugins: { legend: { position: "bottom" }, tooltip: { callbacks: { label: (c) => " " + c.dataset.label + "：" + c.parsed.r + " / 4" } } } }
    });
    charts.alloc = new Chart($("allocChart"), {
      type: "doughnut", data: { labels: ASSETS.map((a) => a.name), datasets: [{ data: [], backgroundColor: [], borderColor: css("--surface"), borderWidth: 3, hoverOffset: 10 }] },
      options: { maintainAspectRatio: false, responsive: true, cutout: "58%", animation: reduce ? false : { animateRotate: true, duration: 800, easing: "easeOutQuart" },
        plugins: { legend: { position: "right" }, tooltip: { callbacks: { label: (c) => " " + c.label + "：" + c.parsed + "%" } } } }
    });
    charts.alloc.$pct = true;
    charts.compare = new Chart($("compareChart"), {
      type: "bar", data: { labels: ASSETS.map((a) => a.name), datasets: [] },
      options: { maintainAspectRatio: false, responsive: true,
        scales: { y: { beginAtZero: true, ticks: { callback: (v) => v + "%" }, grid }, x: { grid: { display: false } } },
        plugins: { legend: { position: "bottom" } } }
    });
    charts.compare.$pct = true;
    charts.stress = new Chart($("stressChart"), {
      type: "bar", data: { labels: MODELS.map((m) => m.name), datasets: [] },
      options: { maintainAspectRatio: false, responsive: true,
        scales: { y: { ticks: { callback: (v) => v + "%" }, grid }, x: { grid: { display: false } } },
        plugins: { legend: { position: "bottom" } } }
    });
    charts.stress.$pct = true;
    // 6.4 未來資產累積：名目、實質兩條線＋報酬 ±2% 帶狀區間；扣到不足的那一段改警告色
    charts.proj = new Chart($("projChart"), {
      type: "line", data: { datasets: [] },
      options: { maintainAspectRatio: false, responsive: true, parsing: false, normalized: true,
        interaction: { mode: "nearest", axis: "x", intersect: false },
        scales: { x: { type: "linear", min: 0, title: { display: true, text: "距今年數" }, ticks: { precision: 0 }, grid },
          y: { beginAtZero: true, ticks: { callback: moneyTick }, grid } },
        elements: { point: { radius: 0, hoverRadius: 3 } },
        plugins: { legend: { position: "bottom", labels: { filter: (it) => !it.text.startsWith("_") } }, tooltip: {
          filter: (c) => !c.dataset.label.startsWith("_"),
          callbacks: { title: (items) => items.length ? "第 " + items[0].parsed.x.toFixed(1) + " 年" : "", label: (c) => " " + c.dataset.label + "：" + fmt(c.parsed.y) } } } }
    });
  }

  /* ---------- 介面產生 ---------- */
  const FIELD_IDS = ["income", "otherIncome", "food", "fixed", "medical", "flexible", "debtPay", "annualReturn",
    "a_cash", "a_stock", "a_bond", "a_gold", "a_reit", "a_re", "a_other", "l_mortgage", "l_student", "l_credit", "l_card", "l_other", "efBuffer",
    "age", "inflation"];
  const HOUSE_IDS = { price: "h_price", downPct: "h_downPct", rate: "h_rate", years: "h_years", ping: "h_ping" };
  const WIKI_BASE = "https://github.com/xuwei5820-human/Asset-allocation-wiki/blob/main/wiki/concepts/";

  function fillInputs() {
    FIELD_IDS.forEach((id) => { $(id).value = S[id]; });
    Object.keys(HOUSE_IDS).forEach((k) => { $(HOUSE_IDS[k]).value = S.housing[k]; });
    $("h_county").innerHTML = '<option value="">不指定（自己填總價）</option>' +
      COUNTY_DATA.map((c) => `<option value="${c.name}">${c.name}（每坪約 ${c.unit} 萬）</option>`).join("");
    $("h_county").value = S.housing.county;
    $("h_ratePlan").innerHTML = RATE_PLANS.map((p) => `<option value="${p.id}">${p.label}</option>`).join("") + '<option value="custom">自訂利率</option>';
    $("c_tier").innerHTML = CHILD_TIERS.map((t, i) => `<option value="${i}">${t.label}</option>`).join("");
    $("c_tier").value = String(S.child.tier);
    $("c_years").value = S.child.years;
    $("efMonths").value = S.efMonths;
    $("efIncludeDebt").checked = !!S.efIncludeDebt;
    document.querySelectorAll("a.wiki-ref[data-wiki]").forEach((a) => { a.href = WIKI_BASE + a.dataset.wiki + ".md"; });
    renderGoals(); renderPresets(); renderQuestions(); renderShocks();
  }

  // 把單一欄位改回狀態中實際採用的值（離開不合法欄位時用）
  function fillValue(t) {
    if (FIELD_IDS.includes(t.id)) t.value = S[t.id];
    else if (t.dataset.house) t.value = S.housing[t.dataset.house];
    else if (t.id === "c_years") t.value = S.child.years;
    else if (t.id === "inflation1") t.value = S.inflation;
    else if (t.dataset.k && t.dataset.k !== "name") { const row = t.closest(".goal"); const g = row && S.goals[+row.dataset.i]; if (g) t.value = g[t.dataset.k]; }
  }

  // 6.5：改總價或頭期比例時，把頭期款寫回購屋目標的今日成本
  // 選了縣市時：總價＝每坪均價 × 坪數，取整到萬元
  function countyPrice() {
    const c = countyOf(S.housing.county);
    return c ? Math.round(c.unit * S.housing.ping) * 10000 : null;
  }
  const ratePlanOf = (rate) => { const p = RATE_PLANS.find((x) => Math.abs(x.rate - rate) < 1e-9); return p ? p.id : "custom"; };
  function syncHouseGoal() {
    const gi = houseGoalIndex(S.goals);
    if (gi < 0) return false;
    S.goals[gi].cost = Math.round(Math.max(0, S.housing.price) * Math.min(100, Math.max(0, S.housing.downPct)) / 100);
    return true;
  }

  function renderGoals() {
    $("goalList").innerHTML = S.goals.map((g, i) => `
      <div class="goal" data-i="${i}">
        <div class="field"><label for="g_name_${i}">目標名稱</label><input type="text" id="g_name_${i}" data-k="name" value="${esc(g.name)}"></div>
        <div class="field"><label for="g_cost_${i}">今日成本</label><input type="number" id="g_cost_${i}" data-k="cost" min="0" step="10000" value="${g.cost}"></div>
        <div class="field"><label for="g_years_${i}">幾年後</label><input type="number" id="g_years_${i}" data-k="years" min="0" max="50" step="1" value="${g.years}"></div>
        <div class="field"><label for="g_assigned_${i}">已指派資金</label><input type="number" id="g_assigned_${i}" data-k="assigned" min="0" step="10000" value="${g.assigned}"></div>
        <div class="goal-actions">
          <button class="icon-btn" type="button" data-up="${i}" aria-label="提高優先順序" ${i === 0 ? "disabled" : ""}>↑</button>
          <button class="icon-btn" type="button" data-down="${i}" aria-label="降低優先順序" ${i === S.goals.length - 1 ? "disabled" : ""}>↓</button>
          <button class="icon-btn" type="button" data-del="${i}" aria-label="刪除目標">刪除</button>
        </div>
        <div class="result" id="g_res_${i}"></div>
      </div>`).join("") || '<p class="muted small">還沒有目標，按「新增目標」開始。</p>';
  }

  const GOAL_PRESETS = [
    { name: "購屋頭期款", cost: 2400000, years: 8, kind: "house" }, { name: "子女教育金", cost: 1000000, years: 18, kind: "edu" },
    { name: "退休準備（勞保勞退以外）", cost: 5000000, years: 30, kind: "retire" }, { name: "購車", cost: 800000, years: 3, kind: "car" },
    { name: "出國進修", cost: 1000000, years: 4, kind: "study" }, { name: "結婚基金", cost: 500000, years: 2, kind: "wedding" }
  ];
  function renderPresets() {
    $("goalPresets").innerHTML = GOAL_PRESETS.map((g, i) => `<button type="button" data-preset="${i}">＋ ${g.name}</button>`).join("");
  }
  function qHTML(q) {
    if (q.auto) return `<div class="q"><div class="auto-q"><div class="qt">${q.q}</div><span id="auto_${q.id}"></span></div></div>`;
    return `<div class="q"><div class="qt">${q.q}</div><div class="opts">${q.o.map((t, v) =>
      `<label><input type="radio" name="${q.id}" id="${q.id}_${v}" value="${v}" ${S.answers[q.id] === v ? "checked" : ""}><span>${t}</span></label>`).join("")}</div></div>`;
  }
  function renderQuestions() {
    $("capQs").innerHTML = CAP_QS.map(qHTML).join("");
    $("willQs").innerHTML = WILL_QS.map(qHTML).join("");
    $("profileScale").innerHTML = MODELS.map((m) => `<div>${m.name}</div>`).join("");
  }
  function renderShocks() {
    $("shockGrid").innerHTML = ASSETS.map((a) => `
      <div class="field"><label for="sh_${a.key}">${a.name} <strong class="num" id="sh_out_${a.key}">${S.shocks[a.key]}%</strong></label>
      <input type="range" id="sh_${a.key}" data-shock="${a.key}" min="-60" max="40" step="1" value="${S.shocks[a.key]}"></div>`).join("");
  }

  /* ---------- 動畫（anime.js；載入失敗或偏好減少動態時一律直接顯示） ---------- */
  const animOK = () => !reduce && typeof window.anime !== "undefined" && typeof anime.animate === "function";
  const clearAnim = (els) => els.forEach((el) => { el.style.opacity = ""; el.style.transform = ""; });
  // 1. KPI 數字從上一個顯示值滾動到新值；中途有新值時從目前數字改朝新目標，結束時一定是精確值
  const kpiState = {};
  // 1a. 拖曳滑桿時數字直接跟手、不跑動畫（避免一直滾動干擾閱讀）；放開或打字、按按鈕才有滾動動畫（2026-12-18）
  let dragging = false;
  document.addEventListener("pointerdown", (e) => { if (e.target.matches && e.target.matches('input[type="range"]')) dragging = true; }, true);
  ["pointerup", "pointercancel"].forEach((t) => document.addEventListener(t, () => { dragging = false; }, true));
  // 1b. NumberFlow（MIT，github.com/barvian/number-flow）：逐位數滾動的數字元件；載入失敗就沿用 anime.js 版
  let nfReady = false;
  if (!reduce) import("https://cdn.jsdelivr.net/npm/number-flow@0.6.2/+esm")
    .then(() => customElements.whenDefined("number-flow")).then(() => { nfReady = true; try { upgradeFlows(); if (!$("tool").hidden) update(); } catch (e) {} }).catch(() => {});
  function makeFlow(kind) {
    const nf = document.createElement("number-flow");
    nf.locales = "zh-TW";
    if (kind === "pct") { nf.format = { maximumFractionDigits: 1 }; nf.numberSuffix = "%"; }
    else if (kind === "spct") { nf.format = { maximumFractionDigits: 1, signDisplay: "exceptZero" }; nf.numberSuffix = "%"; }
    else { nf.format = { maximumFractionDigits: 0 }; nf.numberPrefix = "NT$"; }
    nf.transformTiming = { duration: 900, easing: "cubic-bezier(.22,1,.36,1)" };
    nf.spinTiming = { duration: 900, easing: "cubic-bezier(.22,1,.36,1)" };
    return nf;
  }
  function flowTo(el, v) {
    let nf = el.firstElementChild;
    if (!nf || nf.tagName !== "NUMBER-FLOW") { nf = makeFlow(); el.textContent = ""; el.appendChild(nf); }
    nf.animated = !dragging;
    nf.update(Math.round(v));
  }
  // innerHTML 重畫的區塊：把 <span data-nf="key"> 換成同一個 number-flow 元素（保留舊值才會滾動）
  const flowCache = {};
  function placeFlows(box, vals) {
    if (!nfReady) return;
    Object.keys(vals).forEach((k) => {
      const ph = box.querySelector('[data-nf="' + k + '"]'); if (!ph) return;
      const kind = ph.dataset.kind || "money", v = vals[k]; if (!isFinite(v)) return;
      const nf = flowCache[k] || (flowCache[k] = makeFlow(kind));
      ph.replaceWith(nf); nf.animated = !dragging; nf.update(kind === "money" ? Math.round(v) : +(+v).toFixed(1));
    });
  }
  // 配置表比例條：同一個 <i> 重複使用，寬度才有轉場
  const barCache = {};
  function placeBars(box, w) {
    Object.keys(w).forEach((k) => {
      const ph = box.querySelector('[data-bar="' + k + '"]'); if (!ph) return;
      let bar = barCache[k];
      if (!bar) { bar = barCache[k] = document.createElement("i"); bar.style.setProperty("--c", "var(" + ASSETS.find((a) => a.key === k).color + ")"); }
      ph.replaceWith(bar);
      requestAnimationFrame(() => { bar.style.width = Math.max(0, Math.min(100, w[k])) + "%"; });
    });
  }
  // 滑到配置表某一列（或圓環某一塊）：圓環對應區塊浮起、其他列變淡、中間顯示該資產金額
  let dAllocVals = [], dAllocHover = null;
  function showAllocFocus(i) {
    dAllocHover = i;
    const list = $("dAllocList"), ch = charts.dAlloc, lab = document.querySelector("#tool .dalloc-center .small");
    if (list) list.querySelectorAll("tbody tr").forEach((tr) => { const on = i != null && +tr.dataset.i === i; tr.classList.toggle("on", on); tr.classList.toggle("dim", i != null && !on); });
    if (ch) { try { ch.setActiveElements(i == null ? [] : [{ datasetIndex: 0, index: i }]); ch.update("none"); } catch (e) {} }
    const d = i == null ? null : dAllocVals[i];
    if (lab) lab.textContent = d ? d.name + " " + d.w + "%" : "可配置金額";
    if (d) countTo("dAllocTotal", d.amt); else countTo("dAllocTotal", compute().investable);
  }

  // 進場：儀表板剛出現時，所有 NumberFlow 數字從 0 滾到實際值（讓使用者看得到動態）
  function rollIn() {
    if (!nfReady) return;
    try { upgradeFlows(); renderDash(compute()); } catch (e) {}   // 還是純文字的數字先換成 NumberFlow
    document.querySelectorAll("#tool number-flow").forEach((nf) => {
      const v = nf.value; if (!isFinite(v) || v === 0) return;
      nf.animated = false; nf.update(0);
      requestAnimationFrame(() => requestAnimationFrame(() => { nf.animated = true; nf.update(v); }));
    });
    Object.values(barCache).forEach((bar) => { const w = bar.style.width; bar.style.transition = "none"; bar.style.width = "0";
      void bar.offsetWidth; bar.style.transition = ""; requestAnimationFrame(() => { bar.style.width = w; }); });
  }
  // 數字還是純文字（NumberFlow 晚於第一次計算才載入）時，載入後補換成 NumberFlow
  function upgradeFlows() {
    Object.keys(kpiState).forEach((id) => { const el = $(id), v = kpiState[id].v; if (el && isFinite(v) && /\d/.test(el.textContent) && !el.querySelector("number-flow")) { const nf = makeFlow(); nf.animated = false; el.textContent = ""; el.appendChild(nf); nf.update(Math.round(v)); } });
  }
  function countTo(id, v) {
    const el = $(id), st = kpiState[id] || (kpiState[id] = { v: 0, a: null });
    if (st.a) { try { st.a.cancel(); } catch (e) {} st.a = null; }
    if (nfReady && isFinite(v)) { try { flowTo(el, v); st.v = v; return; } catch (e) {} }
    if (dragging && isFinite(v)) { st.v = v; el.textContent = fmt(v); return; }
    if (!animOK() || !isFinite(v) || !isFinite(st.v) || st.v === v) { st.v = isFinite(v) ? v : 0; el.textContent = fmt(v); return; }
    try {
      st.a = anime.animate(st, { v, duration: 600, ease: "outQuart", onUpdate: () => { el.textContent = fmt(st.v); },
        onComplete: () => { st.v = v; st.a = null; el.textContent = fmt(v); } });
    } catch (e) { st.v = v; st.a = null; el.textContent = fmt(v); }
  }
  // KPI 顯示文字（非數字）時：停止滾動，下次出現數字從 0 開始
  function kpiText(id, text) {
    const st = kpiState[id];
    if (st) { if (st.a) { try { st.a.cancel(); } catch (e) {} st.a = null; } st.v = 0; }
    $(id).textContent = text;
  }
  // 2. 切換步驟時面板依序淡入；被打斷時先把上一批面板還原成完全顯示
  let panelEls = [];
  function enterPanels(n) {
    try { if (panelEls.length && animOK()) anime.remove(panelEls); } catch (e) {}
    clearAnim(panelEls); panelEls = [];
    if (!animOK()) return;
    const els = [...document.querySelectorAll("#step" + n + " .panel")].filter((el) => !el.parentElement.closest(".panel"));
    if (!els.length) return;
    try {
      panelEls = els;
      els.forEach((el) => { el.style.opacity = "0"; el.style.transform = "translateY(12px)"; });
      anime.animate(els, { opacity: [0, 1], translateY: [12, 0], duration: 400, delay: anime.stagger(60), ease: "outQuad",
        onComplete: () => { clearAnim(els); if (panelEls === els) panelEls = []; } });
    } catch (e) { clearAnim(els); panelEls = []; }
  }
  // 3. 新增目標時，只讓最後一張（新的）目標卡滑入
  function enterLastGoal() {
    if (!animOK()) return;
    const el = $("goalList").lastElementChild;
    if (!el || !el.classList.contains("goal")) return;
    try {
      el.style.opacity = "0";
      anime.animate(el, { opacity: [0, 1], translateY: [-8, 0], duration: 350, ease: "outQuad", onComplete: () => clearAnim([el]) });
    } catch (e) { clearAnim([el]); }
  }
  // 4. 訊息區新出現警示時輕微強調一次（比較警示數量，數字變動不會重複觸發）
  const WARN_BOXES = ["houseMsg", "goalMsg", "fundMsg", "ageMsg", "efMsg", "riskMsg", "allocMsg"];
  const warnCount = {};
  function pulseWarns() {
    WARN_BOXES.forEach((id) => {
      const box = $(id); if (!box) return;
      const ws = box.querySelectorAll(".callout.warn"), prev = warnCount[id];
      warnCount[id] = ws.length;
      if (prev == null || ws.length <= prev || !animOK()) return;
      try { anime.animate([...ws].slice(prev), { scale: [0.98, 1], opacity: [0.6, 1], duration: 450, ease: "outQuad" }); } catch (e) {}
    });
  }
  // 5. 結果「意義翻轉」回饋：綠光＝變好（可加 ✓），橘光＝變差；第一次畫面（沒有前值）不觸發
  function flash(el, cls, ms) {
    el.classList.remove("flip-good", "flip-bad", "shine"); void el.offsetWidth; el.classList.add(cls);
    clearTimeout(el._flashT); el._flashT = setTimeout(() => el.classList.remove(cls), ms || 600);
  }
  function flipFeedback(el, good, opt) {
    if (!el || !animOK()) return;
    opt = opt || {};
    try {
      flash(el, good ? "flip-good" : "flip-bad", 500);
      if (opt.pop) anime.animate(el, { scale: [0.88, 1], duration: 300, ease: "outBack(1.7)", onComplete: () => { el.style.transform = ""; } });
      if (good && opt.check) {
        el.querySelectorAll(":scope > .flip-check").forEach((o) => o.remove());
        const c = document.createElement("span");
        c.className = "flip-check"; c.setAttribute("aria-hidden", "true"); c.textContent = "✓"; el.appendChild(c);
        anime.animate(c, { opacity: [0, 1], scale: [0.4, 1], duration: 250, ease: "outBack(1.7)" });
        setTimeout(() => { try { anime.animate(c, { opacity: 0, duration: 300, ease: "outQuad", onComplete: () => c.remove() }); } catch (e) { c.remove(); } }, 900);
        setTimeout(() => c.remove(), 1600);
      }
    } catch (e) { el.style.transform = ""; }
  }
  // 記錄上一次的狀態，只有「有前值且值改變」才算翻轉；值為 undefined 代表此狀態目前不適用
  const flipPrev = {};
  function flipped(key, val) { const p = flipPrev[key]; flipPrev[key] = val; return p !== undefined && val !== undefined && p !== val; }
  function stateFlips(st) {
    try {
      if (flipped("fcf", st.fcf)) flipFeedback($("kFcf").closest(".kpi"), st.fcf, { check: true });
      if (flipped("ef", st.ef)) {
        flipFeedback($("kEf").closest(".kpi"), st.ef, { check: true });
        if (st.ef && animOK()) flash($("efFill"), "shine", 800);
      }
      if (flipped("goal", st.goal)) flipFeedback($("goalBadge"), st.goal, { pop: true });
      if (flipped("house", st.house)) flipFeedback($("houseMsg"), st.house);
      if (flipped("stress", st.stress)) flipFeedback($("stressBadge"), st.stress, { pop: true });
    } catch (e) {}
  }
  // 6. 輸入欄「剛變成」不合理時水平搖一下；持續不合理時不重複
  function markInvalid(t) {
    const was = t.getAttribute("aria-invalid") === "true";
    t.setAttribute("aria-invalid", "true");
    if (was || !animOK()) return;
    try {
      anime.remove(t);
      anime.animate(t, { translateX: [{ to: -5, duration: 60 }, { to: 5, duration: 60 }, { to: -3, duration: 60 }, { to: 3, duration: 60 }, { to: 0, duration: 60 }],
        ease: "inOutSine", onComplete: () => { t.style.transform = ""; } });
    } catch (e) { t.style.transform = ""; }
  }
  // 7. 步驟完成進度：往後走時，前面的步驟標成已完成（第一次變完成時 ✓ 彈出），下方細線填到目前步驟
  const doneSteps = new Set();
  let stepsReady = false;
  function markSteps(n) {
    const nav = document.querySelector("nav.steps"); if (!nav) return;
    const first = !stepsReady; stepsReady = true;
    nav.style.setProperty("--prog", String(n / 4));
    if (first) return; // 載入頁面（含網址直接帶 #step3）不算完成
    nav.querySelectorAll("button[data-step]").forEach((b) => {
      const s = +b.dataset.step, nEl = b.querySelector(".n");
      if (s >= n || doneSteps.has(s) || !nEl) return;
      doneSteps.add(s); b.classList.add("done");
      nEl.textContent = "✓"; nEl.setAttribute("aria-hidden", "true");
      const t = b.querySelector(".t"); if (t) t.insertAdjacentHTML("beforeend", '<span class="sr-only">（已完成）</span>');
      if (!animOK()) return;
      try { anime.animate(nEl, { scale: [0.3, 1], duration: 350, ease: "outBack(1.7)", onComplete: () => { nEl.style.transform = ""; } }); } catch (e) { nEl.style.transform = ""; }
    });
  }

  /* ---------- 術語白話說明（浮動說明框） ---------- */
  // 說明須與本頁計算口徑一致；w＝wiki 頁 slug（沿用 WIKI_BASE），沒有對應頁就留 null
  const GLOSSARY = {
    fcf: { t: "每月自由現金流", d: "每月總收入扣掉生活支出，再扣掉貸款還款後，真正剩下來可以存或投資的錢。", w: null },
    sr: { t: "現金儲蓄率", d: "每月剩下的錢占總收入的比例。例如收入 6 萬、剩 1.2 萬，就是 20%。", w: null },
    nw: { t: "淨資產", d: "你擁有的全部東西（存款、投資、房子）減掉所有欠款後的數字，但不代表都能馬上拿來用。", w: null },
    efGap: { t: "緊急預備金缺口", d: "預備金是失業或急用時撐生活的錢。缺口＝目標金額減掉你現在可動用的現金，還差多少。", w: null },
    riskProfile: { t: "風險屬性", d: "取風險承受能力、承受意願和你能接受的最大虧損三者中最保守的那一個，分成保守到積極五種。", w: null },
    essential: { t: "必要生活費", d: "只算伙食、固定成本、醫藥雜支三項，是計算預備金要準備幾個月的基礎（說法查證中）。", w: null },
    annualReturn: { t: "有效年報酬假設", d: "假設存下來的錢每年平均能長多少 %，只是用來試算的假設，不是保證或預測。", w: "time-value-of-money" },
    goalGrowth: { t: "目標成本跟著通膨漲", d: "目標的價格每年會漲多少 %。本工具假設跟通膨一樣，預設是主計總處近五年 CPI 平均 2.25%。房價、學費的實際漲幅可能更高。", w: "time-value-of-money" },
    monthlySave: { t: "每月應存", d: "為了準時達成目標，扣掉已存好的部分後，從現在起每個月要存多少錢。", w: "goal-funding-gap" },
    assigned: { t: "已指派資金", d: "你已經存好、先劃給這個目標的錢。這筆錢就不再算進預備金或可投資的錢。", w: "goal-funding-gap" },
    dti: { t: "房貸負擔率", d: "每月房貸占每月總收入的比例。比例越高，生活和存錢的空間就越小。", w: "debt-amortization" },
    liquid: { t: "可動用資金", d: "現金與存款扣掉已指派給人生目標的錢，剩下真正能拿來應急的部分。", w: null },
    coverMonths: { t: "可撐月數", d: "如果收入突然中斷，可動用資金大約能支付幾個月的必要生活費。", w: null },
    capacity: { t: "風險承受能力", d: "從收入穩定度、預備金、負債和家庭負擔看，萬一虧錢會不會影響生活和目標。", w: null },
    willingness: { t: "風險承受意願", d: "心理上能不能接受下跌：遇到大跌時，你是忍得住不賣，還是會想全部賣掉。", w: null },
    shock: { t: "市場衝擊情境", d: "假設市場突然大跌（例如股票跌 30%），看看你的組合會變怎樣。是模擬，不是預測。", w: null },
    portfolioPL: { t: "組合損益", d: "每種資產的比例乘上它在情境中的漲跌，加總起來就是整個組合大概賺或賠幾 %。", w: null },
    financial: { t: "金融資產", d: "現金存款、股票、債券、黃金、REITs 的合計，不含房子和其他資產。", w: null },
    investable: { t: "可配置金額", d: "金融資產扣掉已指派給目標的錢和已備好的預備金，剩下能拿來分配的錢。", w: null },
    band: { t: "帶狀區間", d: "圖上的陰影範圍：年報酬比假設高 2% 或低 2% 時，資產可能落在的高低範圍。", w: null },
    nominalReal: { t: "名目與實質", d: "名目是帳面上的金額；實質是扣掉物價上漲後，換成今天的購買力大概值多少。", w: "inflation-real-return" }
  };
  const termHTML = (k, text) => `<span class="term" data-term="${k}" tabindex="0" role="button" aria-haspopup="dialog">${text}</span>`;
  const tip = $("termTip");
  const canHover = !!(window.matchMedia && window.matchMedia("(hover: hover)").matches);
  let tipFor = null, tipBy = "", hideT = 0;
  function placeTip(el) {
    const r = el.getBoundingClientRect(), m = 8, vw = document.documentElement.clientWidth, vh = window.innerHeight;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    let top = r.bottom + 6;
    if (top + th > vh - m && r.top - th - 6 > m) top = r.top - th - 6;   // 下方放不下就放上方
    tip.style.left = Math.max(m, Math.min(r.left, vw - tw - m)) + "px";
    tip.style.top = top + "px";
  }
  function showTip(el, by) {
    const g = GLOSSARY[el.dataset.term]; if (!g) return;
    clearTimeout(hideT);
    if (tipFor === el) { if (by === "click") tipBy = by; return; }
    if (tipFor) { tipFor.removeAttribute("aria-describedby"); tipFor.setAttribute("aria-expanded", "false"); }
    tipFor = el; tipBy = by;
    tip.innerHTML = `<strong>${esc(g.t)}</strong>${esc(g.d)}` +
      (g.w ? `<br><a href="${WIKI_BASE + g.w}.md" target="_blank" rel="noopener">看 wiki 說明 →</a>` : "");
    tip.hidden = false;
    el.setAttribute("aria-describedby", "termTip"); el.setAttribute("aria-expanded", "true");
    placeTip(el);
    if (animOK()) { try { anime.remove(tip); anime.animate(tip, { opacity: [0, 1], translateY: [4, 0], duration: 180, ease: "outQuad" }); } catch (e) {} }
  }
  function hideTip() {
    clearTimeout(hideT);
    if (!tipFor) return;
    tipFor.removeAttribute("aria-describedby"); tipFor.setAttribute("aria-expanded", "false");
    tipFor = null; tipBy = ""; tip.hidden = true;
    try { if (animOK()) anime.remove(tip); } catch (e) {}
    tip.style.opacity = ""; tip.style.transform = "";
  }
  const inTipZone = (n) => !!(n && n.closest && (n.closest(".term") === tipFor || tip.contains(n)));
  document.addEventListener("mouseover", (e) => {
    if (!canHover) return;
    const t = e.target.closest && e.target.closest(".term");
    if (t) showTip(t, "hover"); else if (tip.contains(e.target)) clearTimeout(hideT);
  });
  document.addEventListener("mouseout", (e) => {
    if (!canHover || !tipFor || tipBy === "click" || tipBy === "focus") return;
    if (inTipZone(e.target) && !inTipZone(e.relatedTarget)) { clearTimeout(hideT); hideT = setTimeout(hideTip, 150); }
  });
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest(".term");
    if (t) { e.preventDefault(); if (tipFor === t && tipBy === "click") hideTip(); else showTip(t, "click"); return; }   // preventDefault：點 label 裡的術語不會跳到輸入框
    if (tipFor && !tip.contains(e.target)) hideTip();
  });
  document.addEventListener("keydown", (e) => {
    const t = e.target.closest && e.target.closest(".term");
    if (t && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); if (tipFor === t && tipBy === "click") hideTip(); else showTip(t, "click"); }
    else if (e.key === "Escape" && tipFor) { const f = tipFor; hideTip(); f.focus(); }
  });
  document.addEventListener("focusin", (e) => { const t = e.target.closest && e.target.closest(".term"); if (t && tipFor !== t) showTip(t, "focus"); });
  document.addEventListener("focusout", (e) => {
    if (tipFor && e.target === tipFor && tipBy === "focus" && !inTipZone(e.relatedTarget)) hideTip();
  });
  window.addEventListener("scroll", () => { if (tipFor) hideTip(); }, { passive: true, capture: true });
  window.addEventListener("resize", () => { if (tipFor) hideTip(); });

  /* ---------- 把結果寄給自己 ---------- */
  // 2026-12-13 起由網站寄出（取代計畫書 D10「不接後端」）：POST /api/send-result（Vercel function＋Gmail SMTP，見 web/api/）。
  // 前端只送數字、選項代碼與目標名稱，信件由伺服器依固定格式組出；伺服器不保存信箱與內容。
  // 伺服器寄送失敗時，可改用 mailto（開啟使用者自己的郵件程式，內容用 buildResultSummary()）。
  const RESULT_TRANSPORT = {
    name: "api",
    url: "/api/send-result",
    async send(email, report, website) {
      let res;
      // 25 秒逾時：網路卡住時不讓按鈕一直停在「寄送中」（伺服器端 SMTP 本身 15 秒內會逾時）
      const ac = typeof AbortController === "function" ? new AbortController() : null;
      const timer = ac ? setTimeout(() => ac.abort(), 25000) : 0;
      try {
        res = await fetch(this.url, { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, consent: true, report, website: website || "" }), signal: ac ? ac.signal : undefined });
      } catch (e) { return "network"; }
      finally { clearTimeout(timer); }
      const data = await res.json().catch(() => ({}));
      return res.ok && data.ok ? null : (data.error || "send_failed");
    }
  };
  const MAIL_ERR = {
    email: "信箱格式不正確，請再檢查一次。",
    consent: "請先勾選同意，網站才能幫你寄出。",
    rate: "寄送太頻繁了，請 10 分鐘後再試。",
    not_configured: "網站的寄信功能還沒設定完成。",
    network: "連不上網站伺服器，可能是網路斷線，或是在本機預覽（沒有後端）。",
    send_failed: "寄送失敗，請稍後再試。"
  };
  let mailAddr = "";   // 只留在這次開啟的頁面，不存進 localStorage
  /** 輸入信箱的表單；ctx 用來產生不重複的 id（tool＝細節調整步驟 4、j＝人生結算） */
  function mailFormHTML(ctx) {
    return '<form class="mail-form" data-ctx="' + ctx + '" novalidate>' +
      '<label for="mail-' + ctx + '">你的電子信箱</label>' +
      '<div class="mail-row"><input type="email" id="mail-' + ctx + '" name="email" autocomplete="email" inputmode="email" maxlength="254" placeholder="name@example.com" value="' + esc(mailAddr) + '">' +
      '<button class="btn" type="submit">寄給我</button></div>' +
      '<label class="mail-consent"><input type="checkbox" name="consent"> 我同意把這次的試算摘要送到網站伺服器，寄到上面的信箱；寄出後不會保存。</label>' +
      '<input type="text" name="website" class="mail-hp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
      '<div class="mail-msg" role="status" aria-live="polite"></div></form>';
  }
  /** 送給伺服器的資料：只有數字、選項代碼與目標名稱（伺服器會再驗證一次） */
  function buildMailReport(R) {
    const J = S.journey, played = J.step !== "skipped" && !!(J.marry || J.child || J.house || J.retireAge != null);
    let prev = null;
    if (played && J.prev) { const keep = S; S = clone(J.prev); const P = compute(); S = keep; prev = { goals: J.prev.goals.length, totalC: P.totalC, fcf: P.FCF, level: P.level }; }
    return {
      age: S.age, fcf: R.FCF, sr: R.SR, nw: R.NW, assetsTotal: R.assetsTotal, liabTotal: R.liabTotal,
      efMonths: S.efMonths, efGap: R.efGap,
      goals: R.goals.slice(0, 12).map((g, i) => { const f = R.funding.items[i] || {}; return { name: g.name || "未命名", age: S.age + g.years, gt: g.GT, need: f.need, give: f.give, rate: f.rate }; }),
      totalC: R.totalC, rec: R.rec, level: R.level, investable: R.investable,
      journey: played ? { marry: J.marry, marryAge: J.marryAge, child: J.child, childAge: J.childAge, childNow: J.childNow,
        house: J.house, houseAge: J.houseAge, county: J.house === "buy" && S.housing.county ? S.housing.county : null, retireAge: J.retireAge } : null,
      prev
    };
  }
  function buildResultSummary(R) {
    const d = new Date(), day = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    const M = MODELS[R.level], L = [];
    L.push("資產配置實驗室｜試算摘要（" + day + "）", "");
    L.push("【每月現金流】", "每月自由現金流：" + fmt(R.FCF), "現金儲蓄率：" + (R.SR == null ? "—" : pct(R.SR, 1)), "");
    L.push("【資產負債】", "淨資產：" + fmt(R.NW) + "（資產 " + fmtW(R.assetsTotal) + "／負債 " + fmtW(R.liabTotal) + "）",
      "緊急預備金（目標 " + S.efMonths + " 個月）：" + (R.efGap > 0 ? "還差 " + fmt(R.efGap) : "已足額"), "");
    L.push("【人生目標】");
    if (R.goals.length) {
      R.goals.forEach((g) => L.push("・" + (g.name || "未命名") + "：" + g.years + " 年後約需 " + fmt(g.GT) + "，每月應存 " + fmt(g.c)));
      L.push("所有目標每月合計應存：" + fmt(R.totalC));
    } else L.push("（尚未設定目標）");
    L.push("", "【風險與配置】", "風險屬性（建議）：" + MODELS[R.rec].name + (R.level !== R.rec ? "；目前查看：" + M.name : ""),
      M.name + "配置比例：" + ASSETS.map((a) => a.name + " " + M.w[a.key] + "%").join("、"),
      "可配置金額：" + fmt(R.investable), "");
    L.push("※ 報酬率、通膨、範例組合與衝擊幅度都是教學假設，不是預測，也不是投資建議；本工具不推薦個別金融商品。",
      "※ 這封信由你自己的郵件程式寄出，資產配置實驗室不會收到內容。");
    return { subject: "資產配置實驗室試算摘要 " + day, body: L.join("\n") };
  }
  // 備用：開啟使用者自己的郵件程式（不經過伺服器）
  async function mailtoSend(msg) {
    const sum = buildResultSummary(compute());
    let copied = false;
    try { if (navigator.clipboard) { await navigator.clipboard.writeText(sum.body); copied = true; } } catch (e) {}
    try { window.location.href = "mailto:" + encodeURIComponent(mailAddr) + "?subject=" + encodeURIComponent(sum.subject) + "&body=" + encodeURIComponent(sum.body); } catch (e) {}
    msg.innerHTML = '<div class="callout ok">已嘗試開啟你的郵件程式。' +
      (copied ? "摘要也已複製到剪貼簿；如果郵件程式沒有開啟或內容被截斷，可以直接貼上。" : "如果郵件程式沒有開啟，可能是這台電腦沒有設定預設郵件程式。") + '</div>';
  }
  document.addEventListener("submit", async (e) => {
    const f = e.target.closest && e.target.closest("form.mail-form"); if (!f) return;
    e.preventDefault();
    const el = f.elements, msg = f.querySelector(".mail-msg"), btn = f.querySelector('button[type="submit"]');
    const show = (cls, html) => { msg.innerHTML = '<div class="callout ' + cls + '">' + html + '</div>'; };
    const email = el.email.value.trim(); mailAddr = email;
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email) || email.length > 254) { show("warn", MAIL_ERR.email); el.email.focus(); return; }
    if (!el.consent.checked) { show("warn", MAIL_ERR.consent); el.consent.focus(); return; }
    btn.disabled = true; show("pending", "寄送中…");
    let err;
    try { err = await RESULT_TRANSPORT.send(email, buildMailReport(compute()), el.website.value); }
    catch (e2) { err = "send_failed"; }   // 組報告出錯時也要把按鈕還原
    finally { btn.disabled = false; }
    if (!err) { show("ok", "已寄出到 " + esc(email) + "。幾分鐘內沒收到的話，請看一下垃圾郵件匣。"); return; }
    show("warn", esc(MAIL_ERR[err] || MAIL_ERR.send_failed) +
      (["email", "consent", "rate"].includes(err) ? "" : ' <button type="button" class="icon-btn" data-mailto>改用我的郵件程式寄</button>'));
  });
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-mailto]");
    if (b) mailtoSend(b.closest(".mail-msg"));
  });
  $("mailSlot").innerHTML = mailFormHTML("tool");

  /* ---------- 更新畫面 ---------- */
  function update() {
    const R = compute();
    const C = (n) => css(n);
    const ok = C("--ok"), warn = C("--warn"), accent = C("--accent");

    // 摘要
    countTo("kFcf", R.FCF); $("kFcf").className = "value " + (R.FCF < 0 ? "is-warn" : "");
    $("kSr").innerHTML = R.SR == null ? "收入為 0，無法計算儲蓄率" : termHTML("sr", "現金儲蓄率") + " " + pct(R.SR, 1);
    countTo("kNw", R.NW); $("kNw").className = "value " + (R.NW < 0 ? "is-warn" : "");
    $("kNwSub").textContent = "資產 " + fmtW(R.assetsTotal) + "／負債 " + fmtW(R.liabTotal);
    if (R.efGap > 0) countTo("kEf", R.efGap); else kpiText("kEf", "已足額"); $("kEf").className = "value " + (R.efGap > 0 ? "is-warn" : "is-ok");
    $("kEfSub").innerHTML = "目標 " + S.efMonths + " 個月 " + badge("pending", "待確認");
    $("kRisk").textContent = MODELS[R.rec].name;
    $("kRiskSub").textContent = "能力 " + R.cap.toFixed(0) + "／意願 " + R.will.toFixed(0);

    // 步驟 1：現金流
    const fcfPos = Math.max(0, R.FCF);
    charts.cf.data.datasets = [
      { label: "收入", data: [R.Y, 0], backgroundColor: accent, borderRadius: 4 },
      { label: "必要生活費", data: [0, R.essential3], backgroundColor: C("--c-stock") },
      { label: "彈性支出", data: [0, S.flexible], backgroundColor: C("--c-gold") },
      { label: "債務還款", data: [0, S.debtPay], backgroundColor: C("--c-reit") },
      { label: "自由現金流", data: [0, fcfPos], backgroundColor: ok }
    ];
    charts.cf.update();
    $("cfNote").innerHTML = R.FCF < 0 ? badge("warn", "入不敷出 " + fmt(-R.FCF)) : "儲蓄率 " + pct(R.SR, 1);

    // 步驟 1：目標
    R.goals.forEach((g, i) => {
      const el = $("g_res_" + i); if (!el) return;
      el.innerHTML = g.n === 0
        ? `已到期（不到 1 個月）：還需要一次準備 <strong class="num">${fmt(g.c)}</strong>，這不是每月金額。`
        : `${esc(g.years)} 年後約需 <strong class="num">${fmt(g.GT)}</strong>，扣掉已指派資金未來值後缺口 <strong class="num">${fmt(Math.max(0, g.gap))}</strong>，每月應存 <strong class="num">${fmt(g.c)}</strong>`;
    });
    // 已指派資金超過金融資產：試算假設的錢並不存在（審查 H-2／FIN-5）
    const overAssigned = R.assigned > R.financial;
    charts.goal.data.labels = R.goals.map((g) => g.name || "未命名");
    charts.goal.data.datasets = [
      { type: "bar", label: "每月應存", data: R.goals.map((g) => g.c), backgroundColor: R.goals.map(() => C("--c-stock")), borderRadius: 6, order: 2 },
      { type: "line", label: "每月自由現金流", data: R.goals.map(() => fcfPos), borderColor: ok, backgroundColor: ok, borderDash: [6, 4], pointRadius: 0, borderWidth: 2, order: 1 }
    ];
    charts.goal.update();
    const feasible = R.totalC <= fcfPos;
    $("goalBadge").innerHTML = R.goals.length ? (feasible ? badge("ok", "可行") : badge("warn", "超出預算")) : "";
    $("goalMsg").innerHTML = !R.goals.length ? "" : feasible
      ? `<div class="callout ok">所有目標每月合計應存 <strong class="num">${fmt(R.totalC)}</strong>，在每月自由現金流 <strong class="num">${fmt(fcfPos)}</strong> 之內，剩餘 <strong class="num">${fmt(fcfPos - R.totalC)}</strong>。</div>`
      : `<div class="callout warn">所有目標每月合計應存 <strong class="num">${fmt(R.totalC)}</strong>，超過每月自由現金流 <strong class="num">${fmt(fcfPos)}</strong>，差 <strong class="num">${fmt(R.totalC - fcfPos)}</strong>。可以延後目標、降低金額或增加收入；不要用調高報酬假設來掩蓋缺口。</div>`;
    if (R.goals.some((g) => g.n === 0)) $("goalMsg").innerHTML += `<div class="callout pending">有目標已經到期，它的金額是一次要準備的錢，上面的每月合計把它當成一個月的金額，請把年數改成實際的期限。</div>`;
    if (overAssigned) $("goalMsg").innerHTML += `<div class="callout warn">已指派給目標的資金合計 <strong class="num">${fmt(R.assigned)}</strong>，超過你的金融資產 <strong class="num">${fmt(R.financial)}</strong>（步驟 2）。試算會把不存在的錢當成已經存好，請調低已指派金額或補填資產。</div>`;
    const PAL = [C("--c-stock"), C("--c-gold"), C("--c-bond"), C("--c-reit"), C("--c-re")];

    // 6.2 人生目標時間軸（年齡）
    const maxAge = Math.max(S.age + 5, ...R.timeline.map((t) => t.dueAge));
    charts.age.options.scales.x.min = S.age;
    charts.age.options.scales.x.max = Math.ceil((maxAge + 2) / 5) * 5;
    charts.age.data.datasets = R.timeline.map((t, k) => ({ label: t.name || "未命名", $i: t.i, data: [{ x: t.dueAge, y: t.GT }],
      backgroundColor: PAL[k % 5], borderRadius: 4 }));
    charts.age.update();
    const old = R.timeline.filter((t) => t.dueAge > 100);
    $("ageMsg").innerHTML = old.length ? `<div class="callout warn">「${old.map((t) => esc(t.name)).join("、")}」到期時超過 100 歲，請檢查目前年齡或年數。</div>` : "";

    // 6.3 每月可存的錢怎麼分
    const F = R.funding;
    $("fundBox").hidden = F.noCash;
    if (F.noCash) {
      $("fundList").innerHTML = "";
      $("fundMsg").innerHTML = `<div class="callout warn">本月沒有可存的錢：自由現金流為 ${fmt(R.FCF)}。請先調整收支。</div>`;
    } else {
      charts.fund.options.scales.x.max = F.fcf;
      charts.fund.data.datasets = []
        .concat(F.efMonthly > 0 ? [{ label: "補預備金", data: [F.efMonthly], backgroundColor: C("--c-cash") }] : [])
        .concat(F.items.map((it, k) => ({ label: it.name || "未命名", data: [it.give], backgroundColor: PAL[k % 5], $rate: it.rate })))
        .concat(F.unallocated > 0.5 ? [{ label: "未分配", data: [F.unallocated], backgroundColor: C("--c-other") }] : []);
      charts.fund.update();
      $("fundList").innerHTML = (F.efMonthly > 0 ? `<li><span>補預備金（缺口 ${fmt(R.efGap)} ÷ ${EF_FILL_MONTHS} 個月）</span><span class="num">${fmt(F.efMonthly)}</span></li>` : "") +
        F.items.map((it) => `<li><span>${esc(it.name || "未命名")}：應存 <span class="num">${fmt(it.need)}</span>，分到 <span class="num">${fmt(it.give)}</span></span>` +
          `<span>${it.rate == null ? badge("ok", "已足") : badge(it.rate >= 0.999 ? "ok" : it.rate > 0 ? "pending" : "warn", "達成率 " + pct(it.rate))}</span></li>`).join("") +
        `<li><span>未分配</span><span class="num">${fmt(F.unallocated)}</span></li>`;
      const lack = F.items.filter((it) => it.rate != null && it.rate < 0.999);
      $("fundMsg").innerHTML = lack.length
        ? `<div class="callout warn">每月可存 ${fmt(F.fcf)} 不夠，依優先順序「${lack.map((it) => esc(it.name)).join("、")}」會存不足。可以調整順序、延後年數或降低金額。</div>`
        : `<div class="callout ok">每月可存的錢足夠支應預備金與所有目標。</div>`;
    }

    // 6.5 買房負擔試算
    const H = R.house;
    $("hDown").textContent = fmt(H.down);
    $("hLoan").textContent = H.loan > 0 ? fmt(H.loan) : "不需房貸";
    $("hPay").textContent = H.loan > 0 ? fmt(H.payment) : "—";
    $("hPay").title = H.loan > 0 ? (H.i === 0 ? "月付＝貸款 ÷ 期數" : "月付＝L·i ÷ (1−(1+i)^−n)，i＝" + (H.i * 100).toFixed(3) + "%，n＝" + H.n) : "";
    $("hYears").textContent = H.monthsToDown == null ? "目前存不到" : H.monthsToDown === 0 ? "已存足" : (H.monthsToDown / 12).toFixed(1) + " 年";
    $("hDownFill").style.width = (H.progress * 100).toFixed(1) + "%";
    $("hDownFill").style.background = H.progress >= 1 ? ok : accent;
    $("hDownTxt").textContent = "已指派 " + fmt(H.assigned) + "／頭期款 " + fmt(H.down) + "（" + pct(H.progress) + "）" + (H.monthly > 0 ? "，每月分到 " + fmt(H.monthly) : "");
    const ratioW = H.ratio == null ? 0 : Math.min(1, H.ratio / 0.8);
    $("hRatioFill").style.width = (ratioW * 100).toFixed(1) + "%";
    $("hRatioFill").style.background = H.ratio == null || H.ratio < AFFORD_LINES[0] ? ok : H.ratio < AFFORD_LINES[1] ? C("--pending") : warn;
    $("hRatioBox").setAttribute("aria-label", "房貸負擔率 " + (H.ratio == null ? "—" : pct(H.ratio, 1)));
    $("houseLink").innerHTML = H.goalIndex >= 0
      ? `頭期款會同步寫回「${esc(S.goals[H.goalIndex].name)}」目標的今日成本。`
      : `目前沒有購屋目標，頭期款不會同步；可按上方「＋ 購屋頭期款」新增。`;
    const plan = ratePlanOf(S.housing.rate);
    if ($("h_ratePlan").value !== plan) $("h_ratePlan").value = plan;
    if ($("h_county").value !== S.housing.county) $("h_county").value = S.housing.county;
    const cty = countyOf(S.housing.county);
    $("houseCounty").innerHTML = cty
      ? `${esc(cty.name)}每坪均價約 ${cty.unit} 萬 × ${S.housing.ping} 坪 ≈ ${fmt(countyPrice())}。內政部統計該縣市「中位數家庭買中位數房子」的房貸負擔率為 <strong class="num">${cty.burden.toFixed(1)}%</strong>（七成貸款、20 年），可和下方你的負擔率對照。`
      : `選縣市會用「每坪均價 × 坪數」帶入總價；也可以直接改總價。`;
    let houseMsg = H.loan <= 0 ? `<div class="callout ok">頭期款比例 100%，全額付清，不需房貸。</div>`
      : H.ratio == null ? `<div class="callout pending">月收入為 0，無法計算負擔率。</div>`
      : `<div class="callout ${H.ratio < AFFORD_LINES[0] ? "ok" : "warn"}">每月房貸 ${fmt(H.payment)}，約占月收入 <strong class="num">${pct(H.ratio, 1)}</strong>${H.ratio >= AFFORD_LINES[1] ? "，超過 40% 參考線，壓力很大" : H.ratio >= AFFORD_LINES[0] ? "，介於 30%–40% 參考線之間" : "，低於 30% 參考線"}。參考線為教學假設。</div>`;
    if (plan === "youth" && H.loan > 0) {
      const cap = YOUTH_PRICE_CAP[S.housing.county] || 20000000;
      const over = [];
      if (H.loan > YOUTH_LOAN_CAP) over.push(`貸款 ${fmt(H.loan)} 超過一般額度 1,000 萬（新婚家庭 1,200 萬、育有未成年子女 1,500 萬）`);
      if (S.housing.county && H.price > cap) over.push(`總價超過${esc(S.housing.county)}的上限 ${fmt(cap)}`);
      houseMsg += `<div class="callout ${over.length ? "warn" : "pending"}">新青安 3.0：1.775% 只適用前 3 年，第 4 年起每年少補貼半碼，約到第 7 年回到一般利率，<strong>之後月付會比上面高</strong>。另有年齡未滿 50 歲、本人年所得 200 萬以下、一生限貸一次等條件。` +
        (over.length ? `<br>${over.join("；")}，可能不符資格。` : "") + `</div>`;
    }
    $("houseMsg").innerHTML = houseMsg;

    // 學齡前育兒費用估算
    const cc = childCost(S.child.tier);
    const cgi = goalIndexOf(S.goals, "child");
    $("childOut").innerHTML = `<table class="alloc" style="margin-top:12px"><tr><th>階段</th><th>每月</th><th>月數</th><th>小計</th></tr>` +
      `<tr><td>0–2 歲（托育、奶粉尿布）</td><td class="num">${fmt(cc.m02)}</td><td class="num">36</td><td class="num">${fmt(cc.m02 * 36)}</td></tr>` +
      `<tr><td>3–5 歲（幼兒園）</td><td class="num">${fmt(cc.m35)}</td><td class="num">36</td><td class="num">${fmt(cc.m35 * 36)}</td></tr>` +
      `<tr><td><strong>學齡前合計</strong></td><td></td><td></td><td class="num"><strong>${fmt(cc.total)}</strong></td></tr></table>`;
    $("addChildGoal").textContent = cgi >= 0 ? "更新「" + (S.goals[cgi].name || "未命名") + "」目標的金額與年數" : "＋ 加入目標：" + CHILD_GOAL_NAME;

    // 步驟 2
    const aList = [["現金與存款", S.a_cash, "--c-cash"], ["股票", S.a_stock, "--c-stock"], ["債券", S.a_bond, "--c-bond"], ["黃金", S.a_gold, "--c-gold"],
      ["REITs", S.a_reit, "--c-reit"], ["不動產", S.a_re, "--c-re"], ["其他", S.a_other, "--c-other"]].filter((x) => x[1] > 0);
    charts.asset.data.labels = aList.map((x) => x[0]);
    charts.asset.data.datasets[0].data = aList.map((x) => x[1]);
    charts.asset.data.datasets[0].backgroundColor = aList.map((x) => C(x[2]));
    charts.asset.data.datasets[0].borderColor = C("--surface");
    charts.asset.update();
    charts.bs.data.datasets[0].data = [R.assetsTotal, R.liabTotal, R.NW];
    charts.bs.data.datasets[0].backgroundColor = [accent, warn, R.NW >= 0 ? ok : warn];
    charts.bs.update();

    $("efMonthsOut").textContent = S.efMonths;
    const ratio = Math.min(1, R.efRatio);
    $("efFill").style.width = (ratio * 100).toFixed(1) + "%";
    $("efFill").style.background = R.efGap > 0 ? warn : ok;
    $("efTarget").textContent = fmtW(R.EFt);
    $("efAvail").textContent = fmtW(R.Lavail);
    $("efCover").textContent = R.coverMonths == null ? "—" : R.coverMonths.toFixed(1) + " 個月";
    $("efBadge").innerHTML = R.efGap > 0 ? badge("warn", "完成 " + pct(R.efRatio)) : badge("ok", "已足額");
    const essTxt = "必要支出每月 " + fmt(R.essentialEF) + (S.efIncludeDebt ? "（含債務還款）" : "（伙食＋固定成本＋醫藥雜支）");
    if (R.efGap > 0) {
      const months = R.FCF > 0 ? Math.ceil(R.efGap / R.FCF) : null;
      $("efMsg").innerHTML = `<div class="callout warn">${essTxt}，${S.efMonths} 個月加備用金共需 ${fmt(R.EFt)}，還差 <strong class="num">${fmt(R.efGap)}</strong>。${R.funding.efMonthly > 0 ? "試算以每月自由現金流撥 " + fmt(R.funding.efMonthly) + "，約 " + Math.ceil(R.efGap / R.funding.efMonthly - 1e-9) + " 個月補足（不從現有投資扣）" + (months && months < Math.ceil(R.efGap / R.funding.efMonthly - 1e-9) ? "；若自由現金流全部拿來補，約 " + months + " 個月。" : "。") : "目前沒有自由現金流可補足，請先調整收支。"}</div>`;
    } else {
      $("efMsg").innerHTML = `<div class="callout ok">${essTxt}，可動用資金已能撐 ${R.coverMonths == null ? "—" : R.coverMonths.toFixed(1)} 個月，超過設定的 ${S.efMonths} 個月。</div>`;
    }

    // 步驟 3
    const autoTxt = (v, t) => `<span class="small muted">${t}</span> ${badge("assume", v + " / 4")}`;
    if ($("auto_c3")) $("auto_c3").innerHTML = autoTxt(R.c3, "已完成 " + pct(Math.min(1, R.efRatio)));
    if ($("auto_c4")) $("auto_c4").innerHTML = autoTxt(R.c4, "還款占收入 " + pct(R.dti, 1));
    $("riskName").textContent = MODELS[R.rec].name;
    [...$("profileScale").children].forEach((d, i) => d.classList.toggle("on", i === R.rec));
    charts.riskBar.data.datasets[0].data = [R.cap, R.will];
    charts.riskBar.data.datasets[0].backgroundColor = [C("--c-stock"), C("--c-gold")];
    charts.riskBar.update();
    const pc = R.capItems.map(() => C("--c-stock")).concat(R.willItems.map(() => C("--c-gold")));
    charts.radar.data.datasets = [{ label: "得分（藍＝能力、金＝意願）", data: R.capItems.concat(R.willItems), borderColor: accent, backgroundColor: accent + "26",
      pointBackgroundColor: pc, pointBorderColor: pc, pointRadius: 5, borderWidth: 2 }];
    charts.radar.options.scales.r.pointLabels.color = C("--ink");
    charts.radar.update();
    let rmsg = `承受能力屬「${MODELS[R.capL].name}」、承受意願屬「${MODELS[R.willL].name}」`;
    rmsg += R.w3NoFit
      ? `；你可接受的最大虧損 ${ACCEPT_LOSS[S.answers.w3]}% 比所有範例組合在預設衝擊下的跌幅都小，所以先列為「${MODELS[R.rec].name}」。這種情況可以多放現金或定存，或重新想想能接受多少波動。`
      : R.w3L < Math.min(R.capL, R.willL)
        ? `，但你可接受的最大虧損是 ${ACCEPT_LOSS[S.answers.w3]}%，在預設衝擊下只有「${MODELS[R.w3L].name}」以下的組合跌幅在這之內，所以建議「${MODELS[R.rec].name}」。`
        : `，取較低者為「${MODELS[R.rec].name}」。`;
    // 只有在推薦確實由能力或意願決定時，才補充兩者落差的說明（W3 上限生效時不適用）
    if (Math.abs(R.capL - R.willL) >= 2 && R.rec === Math.min(R.capL, R.willL) && !R.w3NoFit) rmsg += R.capL > R.willL
      ? "你的財務條件能承擔更多波動，但心理上不一定忍得住，大跌時可能被迫退出，所以依意願配置。"
      : "你願意承擔風險，但財務條件撐不住大幅虧損。需要高報酬不是提高風險等級的理由。";
    const w3Binds = R.w3NoFit || R.w3L < Math.min(R.capL, R.willL);
    $("riskMsg").innerHTML = `<div class="callout ${Math.abs(R.capL - R.willL) >= 2 || w3Binds ? "warn" : "ok"}">${rmsg}</div>`;

    // 步驟 4
    const M = MODELS[R.level];
    $("levelChips").innerHTML = MODELS.map((m, i) => `<button type="button" data-level="${i}" class="${i === R.level ? "on" : ""} ${i === R.rec ? "rec" : ""}">${m.name}</button>`).join("");
    $("allocTitle").textContent = M.name + "配置比例";
    $("investableNote").innerHTML = termHTML("investable", "可配置金額") + " " + fmt(R.investable);
    charts.alloc.data.datasets[0].data = ASSETS.map((a) => M.w[a.key]);
    charts.alloc.data.datasets[0].backgroundColor = ASSETS.map((a) => C(a.color));
    charts.alloc.data.datasets[0].borderColor = C("--surface");
    charts.alloc.update();

    const cur = { stock: S.a_stock, bond: S.a_bond, gold: S.a_gold, reit: S.a_reit, cash: S.a_cash };
    const curT = R.financial || 1;
    $("allocTable").innerHTML = `<thead><tr><th>資產</th><th>建議比例</th><th>建議金額</th><th>目前比例</th></tr></thead><tbody>` +
      ASSETS.map((a) => `<tr><td><span class="swatch" style="background:var(${a.color})"></span>${a.name}</td><td class="num">${M.w[a.key]}%</td><td class="num">${fmt(R.investable * M.w[a.key] / 100)}</td><td class="num">${(cur[a.key] / curT * 100).toFixed(0)}%</td></tr>`).join("") +
      `</tbody>`;
    let amsg = "";
    // 2026-12-18 使用者要求刪除：預備金缺口提醒、每月定期定額提醒、可配置金額算式註記（預備金缺口在步驟 2 仍有提醒）
    const near = R.goals.filter((g) => g.years <= 3);
    if (near.length) amsg += `<div class="callout pending">「${near.map((g) => esc(g.name)).join("、")}」在 3 年內到期，這筆錢較適合放現金或短期債券，不要放進這個長期組合。</div>`;
    if (R.investable <= 0) amsg += `<div class="callout warn">扣掉已指派給目標的資金與已備妥的緊急預備金後，目前沒有可配置金額，表格金額為 0。比例仍可作為之後每月投入的參考。</div>`;
    $("allocMsg").innerHTML = amsg;

    charts.compare.data.datasets = [
      { label: "目前持有", data: ASSETS.map((a) => +(cur[a.key] / curT * 100).toFixed(1)), backgroundColor: C("--c-other"), borderRadius: 4 },
      { label: "建議（" + M.name + "）", data: ASSETS.map((a) => M.w[a.key]), backgroundColor: ASSETS.map((a) => C(a.color)), borderRadius: 4 }
    ];
    charts.compare.update();

    const losses = MODELS.map((m) => +(R.lossOf(m.w) * 100).toFixed(1));
    const accept = -ACCEPT_LOSS[S.answers.w3];
    charts.stress.data.datasets = [
      { type: "bar", label: "情境損益", data: losses, backgroundColor: losses.map((v, i) => i === R.level ? (v < accept ? warn : accent) : C("--c-other") + "99"), borderRadius: 6, order: 2 },
      { type: "line", label: "你可接受的最大虧損", data: MODELS.map(() => accept), borderColor: warn, borderDash: [6, 4], pointRadius: 0, borderWidth: 2, order: 1 }
    ];
    charts.stress.update();
    const myLoss = losses[R.level];
    $("stressBadge").innerHTML = myLoss < accept ? badge("warn", M.name + " " + myLoss + "%，超出可接受") : badge("ok", M.name + " " + myLoss + "%");
    ASSETS.forEach((a) => { const o = $("sh_out_" + a.key); if (o) o.textContent = (S.shocks[a.key] > 0 ? "+" : "") + S.shocks[a.key] + "%"; });

    // 6.4 未來資產累積
    const P = R.proj;
    const cmax = Math.max(100000, Math.ceil(Math.max(0, R.FCF) * 2 / 10000) * 10000);
    $("projContrib").max = cmax; $("projContrib").value = P.contribution;
    $("projContribOut").textContent = fmt(P.contribution) + (S.projContribution == null ? "（＝自由現金流）" : "");
    $("projFollow").hidden = S.projContribution == null;
    $("projReturn").value = S.annualReturn; $("projReturnOut").textContent = S.annualReturn + "%";
    if (document.activeElement !== $("annualReturn")) $("annualReturn").value = S.annualReturn;
    $("inflation").value = S.inflation; $("inflationOut").textContent = S.inflation + "%" + (S.inflation === LIFE_STATS.cpi5 ? "（近五年平均）" : "");
    $("inflationAvg").hidden = S.inflation === LIFE_STATS.cpi5;
    if (document.activeElement !== $("inflation1")) $("inflation1").value = S.inflation;
    const xy = (pts, k) => pts.map((p) => ({ x: p.x, y: p[k], short: p.short }));
    charts.proj.options.scales.x.max = P.years;
    charts.proj.data.datasets = [
      { label: "_高", data: xy(R.projHi.points, "nominal"), borderWidth: 0, pointRadius: 0, fill: false, order: 4 },
      { label: "報酬 ±" + PROJ_BAND + "% 區間", data: xy(R.projLo.points, "nominal"), borderWidth: 0, pointRadius: 0, backgroundColor: accent + "22", fill: "-1", order: 3 },
      { label: "名目餘額", data: xy(P.points, "nominal"), borderColor: accent, backgroundColor: accent, borderWidth: 2, order: 1,
        segment: { borderColor: (c) => c.p1.raw && c.p1.raw.short ? warn : undefined } },
      { label: "實質餘額（扣通膨）", data: xy(P.points, "real"), borderColor: C("--c-gold"), backgroundColor: C("--c-gold"), borderWidth: 2, borderDash: [6, 4], order: 2 }
    ];
    charts.proj.update();
    // 2026-12-18 使用者要求刪除：未來資產累積下方的試算摘要框（projMsg）

    pulseWarns();
    stateFlips({ fcf: R.FCF >= 0, ef: R.efGap <= 0, goal: R.goals.length ? feasible : undefined,
      house: H.loan > 0 && H.ratio != null ? H.ratio < AFFORD_LINES[1] : undefined, stress: !(myLoss < accept) });
    renderDash(R);
    save();
    if ($("jCard") && $("jCard").innerHTML) renderJourneyLive(R);
  }

  /* ---------- 儀表板總覽與編輯面板（2026-12-16）：只讀 compute() 結果，不另做財務計算 ---------- */
  // 自訂配置：另存一個 key，不動狀態 S 的結構；合計剛好 100% 才套用到儀表板
  const CUSTOM_KEY = "aal-custom-alloc-v1";
  let CUSTOM = { on: false, w: null };
  const sumW = (w) => ASSETS.reduce((t, a) => t + w[a.key], 0);
  function loadCustom() {
    try {
      const c = JSON.parse(localStorage.getItem(CUSTOM_KEY) || "null");
      if (c && c.w && ASSETS.every((a) => isFinite(c.w[a.key]) && c.w[a.key] >= 0 && c.w[a.key] <= 100))
        CUSTOM = { on: !!c.on, w: Object.fromEntries(ASSETS.map((a) => [a.key, Math.round(c.w[a.key])])) };
    } catch (e) {}
  }
  const saveCustom = () => { try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(CUSTOM)); } catch (e) {} };
  function activeAlloc(R) {
    const M = MODELS[R.level];
    const valid = CUSTOM.on && CUSTOM.w && sumW(CUSTOM.w) === 100;
    return { M, w: valid ? CUSTOM.w : M.w, custom: valid, draft: !!(CUSTOM.on && CUSTOM.w && !valid) };
  }
  const signFmt = (v) => (v < 0 ? "−" : "+") + fmt(Math.abs(v));
  const pctSign = (v) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(1).replace(/\.0$/, "") + "%";
  const toneOf = (v) => v > 0 ? "up" : v < 0 ? "dn" : "flat";
  let dRange = 0;   // 0＝全部，否則顯示前 N 年

  function initDash() {
    loadCustom();
    const C = (n) => css(n);
    const grid = { color: css("--line") };
    charts.dProj = new Chart($("dProjChart"), {
      type: "line", data: { datasets: [] },
      options: { maintainAspectRatio: false, responsive: true, parsing: false, normalized: true,
        interaction: { mode: "nearest", axis: "x", intersect: false },
        scales: { x: { type: "linear", min: 0, ticks: { precision: 0, callback: (v) => v + " 年" }, grid: { display: false } },
          y: { beginAtZero: true, ticks: { callback: moneyTick, maxTicksLimit: 5 }, grid, border: { display: false } } },
        elements: { point: { radius: 0, hoverRadius: 4 }, line: { tension: .25 } },
        plugins: { legend: { position: "top", align: "end", labels: { boxWidth: 8 } }, tooltip: {
          callbacks: { title: (items) => items.length ? "第 " + items[0].parsed.x.toFixed(1) + " 年（" + (S.age + Math.floor(items[0].parsed.x)) + " 歲）" : "", label: (c) => " " + c.dataset.label + "：" + fmt(c.parsed.y) } } } }
    });
    charts.dAlloc = new Chart($("dAllocChart"), {
      type: "doughnut", data: { labels: ASSETS.map((a) => a.name), datasets: [{ data: [], backgroundColor: [], borderColor: "transparent", borderWidth: 0, spacing: 3, borderRadius: 4, hoverOffset: 6 }] },
      options: { maintainAspectRatio: false, responsive: true, cutout: "74%", plugins: { legend: { display: false }, tooltip: { callbacks: { label: (c) => " " + c.label + "：" + c.parsed + "%" } } } }
    });
    charts.dAlloc.options.onHover = (e, els) => { const i = els.length ? els[0].index : null; if (i !== dAllocHover) showAllocFocus(i); };
    charts.dAlloc.options.plugins.tooltip.enabled = false;   // 中間的金額已經顯示，不再疊一個提示框
    const dl = $("dAllocList");
    dl.addEventListener("mouseover", (e) => { const tr = e.target.closest("tbody tr"); if (tr && +tr.dataset.i !== dAllocHover) showAllocFocus(+tr.dataset.i); });
    dl.addEventListener("mouseleave", () => showAllocFocus(null));
    $("dAllocChart").addEventListener("mouseleave", () => showAllocFocus(null));
    // 自訂配置滑桿
    $("customSliders").innerHTML = ASSETS.map((a) => `<div class="cw"><label for="cw_${a.key}"><span class="swatch" style="background:var(${a.color})"></span>${a.name}</label>` +
      `<input type="range" id="cw_${a.key}" data-cw="${a.key}" min="0" max="100" step="1"><output id="cw_out_${a.key}" for="cw_${a.key}"></output></div>`).join("");
    const panel = $("customPanel");
    const refresh = () => { saveCustom(); const R = compute(); renderCustom(R); renderDash(R); };
    const ensureW = () => { if (!CUSTOM.w) CUSTOM.w = clone(MODELS[compute().level].w); };
    panel.addEventListener("input", (e) => {
      e.stopPropagation();   // 不交給全域的欄位處理（那是狀態 S 的欄位）
      const k = e.target.dataset.cw; if (!k) return;
      ensureW(); CUSTOM.on = true; CUSTOM.w[k] = Math.round(num(e.target.value)); refresh();
    });
    panel.addEventListener("change", (e) => {
      e.stopPropagation();
      if (e.target.id === "customOn") { ensureW(); CUSTOM.on = e.target.checked; refresh(); }
    });
    panel.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.id === "customFromModel") { e.stopPropagation(); CUSTOM.w = clone(MODELS[compute().level].w); CUSTOM.on = true; refresh(); }
      else if (b.id === "customFill") {   // 不足的放進現金；超過的先從現金扣，現金不夠再從比例最大的資產扣
        e.stopPropagation(); ensureW(); let d = 100 - sumW(CUSTOM.w);
        if (d > 0) CUSTOM.w.cash += d;
        else { const order = ["cash"].concat(ASSETS.map((a) => a.key).filter((k) => k !== "cash").sort((x, y) => CUSTOM.w[y] - CUSTOM.w[x]));
          for (const k of order) { if (d >= 0) break; const t = Math.min(CUSTOM.w[k], -d); CUSTOM.w[k] -= t; d += t; } }
        CUSTOM.on = true; refresh();
      }
    });
    // 編輯面板：分頁、KPI 卡、儀表板上的「編輯」都會打開它
    const tool = $("tool");
    tool.addEventListener("click", (e) => {
      const r = e.target.closest("[data-range]");
      if (r) { dRange = +r.dataset.range; $("dProjRange").querySelectorAll("button").forEach((b) => b.classList.toggle("on", b === r)); renderDash(compute()); return; }
      if (e.target.closest(".term")) return;   // 點術語是看說明，不開面板
      const o = e.target.closest("[data-open]");
      if (o) { openEditor(+o.dataset.open, o.dataset.scroll); return; }
      if (e.target.closest("#editClose")) { closeEditor(); return; }
      if (e.target.closest("#mailJump")) openEditor(4, "mailPanel");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || $("editor").hidden || ($("j3d") && !$("j3d").hidden)) return;
      closeEditor(); const sel = document.querySelector('nav.steps button[aria-selected="true"]'); if (sel) sel.focus();
    });
    // 頂部列高度（手機版編輯面板從這裡往下展開）
    if (window.ResizeObserver) new ResizeObserver(() => tool.style.setProperty("--barH", $("dashTop").offsetHeight + "px")).observe($("dashTop"));
  }
  const isPhone = () => window.matchMedia && window.matchMedia("(max-width: 640px)").matches;
  function openEditor(n, scrollId) {
    const ed = $("editor");
    ed.hidden = false; $("tool").classList.add("editing");
    go(n, false, true);
    requestAnimationFrame(() => {
      resizeCharts();   // 分頁裡的圖在收起時建立，展開後重新量尺寸
      const target = scrollId && $(scrollId);
      if (isPhone()) { if (target) target.scrollIntoView({ block: "start" }); else ed.scrollTop = 0; return; }
      (target || ed).scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    });
  }
  function closeEditor() { $("editor").hidden = true; $("tool").classList.remove("editing"); requestAnimationFrame(resizeCharts); }
  function toggleEditor(n) {
    const sel = document.querySelector('nav.steps button[aria-selected="true"]');
    if (!$("editor").hidden && sel && +sel.dataset.step === n) closeEditor(); else openEditor(n);
  }

  function renderCustom(R) {
    if (!$("customPanel")) return;
    const M = MODELS[R.level], w = CUSTOM.w || M.w, total = sumW(w);
    $("customOn").checked = !!CUSTOM.on;
    $("customPanel").classList.toggle("off", !CUSTOM.on);
    ASSETS.forEach((a) => {
      const inp = $("cw_" + a.key); if (document.activeElement !== inp) inp.value = w[a.key];
      $("cw_out_" + a.key).innerHTML = w[a.key] + "%<span class=\"ref\">建議 " + M.w[a.key] + "%</span>";
    });
    const d = 100 - total;
    $("customSum").innerHTML = d === 0 ? badge("ok", "合計 100%，符合總資產限制") : badge("warn", "合計 " + total + "%，" + (d > 0 ? "還差 " + d : "超過 " + (-d)) + "%");
    $("customFill").disabled = d === 0;
    if (!CUSTOM.on || !CUSTOM.w) { $("customCompare").innerHTML = ""; return; }
    const lossM = R.lossOf(M.w) * 100, lossC = R.lossOf(w) * 100, accept = -ACCEPT_LOSS[S.answers.w3];
    $("customCompare").innerHTML = `<div class="table-scroll" style="margin-top:14px"><table class="alloc"><thead><tr><th>資產</th><th>建議（${M.name}）</th><th>自訂</th><th>差額</th><th>自訂金額</th></tr></thead><tbody>` +
      ASSETS.map((a) => { const dd = w[a.key] - M.w[a.key]; return `<tr><td><span class="swatch" style="background:var(${a.color})"></span>${a.name}</td><td>${M.w[a.key]}%</td><td>${w[a.key]}%</td><td class="${toneOf(dd)}">${dd === 0 ? "—" : (dd > 0 ? "+" : "−") + Math.abs(dd) + "%"}</td><td>${fmt(R.investable * w[a.key] / 100)}</td></tr>`; }).join("") +
      `</tbody></table></div><p class="note">市場衝擊情境下的組合損益（用上方「市場衝擊情境」的幅度）：建議 <strong class="num">${pctSign(+lossM.toFixed(1))}</strong>、自訂 <strong class="num ${lossC < accept ? "dn" : ""}">${pctSign(+lossC.toFixed(1))}</strong>；你可接受的最大虧損 ${accept}%。預期報酬與波動需要各資產的報酬假設，查到公開資料並確認後再加上。</p>`;
  }

  // 結論卡（2026-12-16）：依現有結果用固定規則組句，優先順序：收支 → 預備金 → 人生目標 → 狀態良好；不另做財務計算
  function renderVerdict(R, A, shorts, loss, accept) {
    if (!$("verdict")) return;
    const M = A.M;
    const efM = R.funding.efMonthly, efMonths = efM > 0 ? Math.ceil(R.efGap / efM - 1e-9) : null;
    const plan = A.custom ? "自訂比例" : "「" + M.name + "」組合";
    let tone, tag, title, sub;
    if (R.FCF < 0) {
      tone = "warn"; tag = "先處理收支";
      title = "每月入不敷出 " + fmt(-R.FCF) + "，先把收支調回正數";
      sub = "收支是負的時候，補預備金、存人生目標和投資都還沒辦法開始。可以先從彈性支出或債務還款下手。";
    } else if (R.efGap > 0) {
      tone = "pending"; tag = "先補預備金";
      title = "每月可存 " + fmt(R.FCF) + "，先補緊急預備金，再開始投資";
      sub = "預備金還差 " + fmt(R.efGap) + (efMonths ? "，每月撥 " + fmt(efM) + "，約 " + efMonths + " 個月補足" : "") + "。補足之後，可投資的錢照" + plan + "配置。";
    } else if (shorts.length) {
      tone = "pending"; tag = "人生目標要調整";
      title = "預備金已足，但有 " + shorts.length + " 個人生目標到期時資金不夠";
      sub = "「" + shorts.map((e) => e.name || "未命名").join("、") + "」到期時共還差 " + fmt(shorts.reduce((t, e) => t + e.shortfall, 0)) + "。可以延後目標、降低金額，或提高每月投入。";
    } else {
      tone = "ok"; tag = "狀態良好";
      title = "收支、預備金與人生目標都在軌道上";
      sub = "可投資的錢照" + plan + "配置，每月繼續定期投入。";
    }
    if (loss < accept) sub += "另外，目前配置在市場衝擊情境下約 " + pctSign(+loss.toFixed(1)) + "，超過你可接受的 " + pctSign(accept) + "。";
    $("verdict").className = "verdict t-" + tone;
    $("vTag").textContent = tag; $("vTitle").textContent = title; $("vSub").textContent = sub;
    // 下一步：依狀態挑最多 3 個，第一個是主要按鈕；都是打開編輯面板的對應位置
    const acts = [];
    if (R.FCF < 0) acts.push([1, "", "調整收支"]);
    if (R.efGap > 0) acts.push([2, "efMsg", "看預備金怎麼補"]);
    if (shorts.length) acts.push([1, "goalMsg", "調整人生目標"]);
    if (R.FCF >= 0) acts.push([4, "customPanel", A.custom ? "調整自訂比例" : "看配置、自訂比例"]);
    if (acts.length < 3) acts.push([4, "mailPanel", "把結果寄給我"]);
    $("vActs").innerHTML = acts.slice(0, 3).map(([o, sc, t], i) =>
      `<button type="button" class="btn${i ? " ghost" : ""}" data-open="${o}"${sc ? ` data-scroll="${sc}"` : ""}>${t}</button>`).join("");
  }

  function renderDash(R) {
    if (!charts.dProj) return;
    const C = (n) => css(n), accent = C("--accent"), warn = C("--warn"), gold = C("--c-gold");
    // 1. 未來資產累積
    const P = R.proj, maxX = dRange ? Math.min(dRange, P.years) : P.years;
    const pts = (k) => P.points.filter((p) => p.x <= maxX + 1e-9).map((p) => ({ x: p.x, y: p[k], short: p.short }));
    const shorts = P.events.filter((e) => e.shortfall > 0);
    $("dProjSub").textContent = "起始 " + fmtW(P.start) + "・每月投入 " + fmtW(P.contribution) + "・年報酬 " + S.annualReturn + "%・通膨 " + S.inflation + "%";
    const inRange = P.points.filter((p) => p.x <= maxX + 1e-9);
    const atEnd = inRange[inRange.length - 1] || { x: 0, nominal: 0, real: 0 };
    const peak = inRange.reduce((b, p) => (p.nominal > b.nominal ? p : b), inRange[0] || atEnd);
    // 頭條：人生目標能不能如期支付（全部期間）＋區間內最高累積；期末餘額退到次要
    $("dProjFigs").innerHTML = `<div class="fig"><div class="k">人生目標</div><div class="v ${shorts.length ? "dn" : P.events.length ? "up" : ""}">${P.events.length ? (P.events.length - shorts.length) + " / " + P.events.length + " 筆可如期支付" : "沒有設定目標"}</div></div>` +
      `<div class="fig"><div class="k">${dRange ? "前 " + maxX + " 年" : ""}最高累積（${S.age + Math.floor(peak.x)} 歲）</div><div class="v"><span data-nf="peak">${fmt(peak.nominal)}</span></div></div>` +
      `<div class="fig sub"><div class="k">第 ${+maxX.toFixed(1)} 年餘額（扣通膨後）</div><div class="v small"><span data-nf="end">${fmt(atEnd.nominal)}</span><span class="muted">（${fmt(atEnd.real)}）</span></div></div>`;
    placeFlows($("dProjFigs"), { peak: peak.nominal, end: atEnd.nominal });
    charts.dProj.options.scales.x.max = maxX;
    charts.dProj.data.datasets = [
      { label: "名目餘額", data: pts("nominal"), borderColor: accent, borderWidth: 2.2, fill: "origin", order: 1,
        backgroundColor: (ctx) => { const a = ctx.chart.chartArea; if (!a) return accent + "22"; const g = ctx.chart.ctx.createLinearGradient(0, a.top, 0, a.bottom); g.addColorStop(0, accent + "55"); g.addColorStop(1, accent + "00"); return g; },
        segment: { borderColor: (c) => c.p1.raw && c.p1.raw.short ? warn : undefined } },
      { label: "實質餘額", data: pts("real"), borderColor: gold, backgroundColor: gold, borderWidth: 1.6, borderDash: [5, 4], fill: false, order: 2 }
    ];
    charts.dProj.update();

    // 2. 資產配置（自訂合計 100% 時用自訂，否則用建議／所選組合）
    const A = activeAlloc(R), M = A.M;
    charts.dAlloc.data.datasets[0].data = ASSETS.map((a) => A.w[a.key]);
    charts.dAlloc.data.datasets[0].backgroundColor = ASSETS.map((a) => C(a.color));
    charts.dAlloc.data.datasets[0].borderColor = "transparent";   // 玻璃卡片底是半透明，改用 spacing 留縫
    charts.dAlloc.update();
    countTo("dAllocTotal", R.investable);
    $("dAllocSub").textContent = A.custom ? "自訂比例（對照建議：" + M.name + "）" : M.name + (R.level === R.rec ? "・依問卷建議" : "・你選的組合") + "・教學用範例";
    // 表格多一欄「衝擊情境」（原本在五種資產卡片，2026-12-16 併進來）
    $("dAllocList").innerHTML = `<thead><tr><th>資產</th><th>比例</th>${A.custom ? "<th>對照建議</th>" : ""}<th>金額</th><th title="市場衝擊情境的漲跌幅，是情境假設，不是預測">衝擊</th></tr></thead><tbody>` +
      ASSETS.map((a, i) => { const dd = A.w[a.key] - M.w[a.key], sh = S.shocks[a.key];
        return `<tr data-i="${i}"><td><span class="dot" style="background:var(${a.color})"></span>${a.name}<span class="wbar"><span data-bar="${a.key}"></span></span></td>` +
          `<td><span data-nf="w_${a.key}" data-kind="pct">${A.w[a.key]}%</span></td>` +
          (A.custom ? `<td class="${dd > 0 ? "delta-up" : dd < 0 ? "delta-dn" : ""}">${dd === 0 ? "—" : (dd > 0 ? "▲ " : "▼ ") + Math.abs(dd) + "%"}</td>` : "") +
          `<td><span data-nf="amt_${a.key}">${fmt(R.investable * A.w[a.key] / 100)}</span></td><td class="${toneOf(sh)}"><span data-nf="sh_${a.key}" data-kind="spct">${pctSign(sh)}</span></td></tr>`; }).join("") + `</tbody>`;
    const fv = {}; ASSETS.forEach((a) => { fv["w_" + a.key] = A.w[a.key]; fv["amt_" + a.key] = R.investable * A.w[a.key] / 100; fv["sh_" + a.key] = S.shocks[a.key]; });
    placeFlows($("dAllocList"), fv);
    placeBars($("dAllocList"), A.w);
    dAllocVals = ASSETS.map((a) => ({ name: a.name, amt: R.investable * A.w[a.key] / 100, w: A.w[a.key] }));
    if (dAllocHover != null) showAllocFocus(dAllocHover);
    const loss = R.lossOf(A.w) * 100, accept = -ACCEPT_LOSS[S.answers.w3];
    let am = `<p class="dnote">市場衝擊情境下組合損益 <strong class="num ${loss < accept ? "dn" : ""}">${pctSign(+loss.toFixed(1))}</strong>，你可接受 ${accept}%。</p>`;
    if (A.draft) am = `<div class="callout pending">自訂比例合計 ${sumW(CUSTOM.w)}%，要剛好 100% 才會套用；目前先顯示「${M.name}」。</div>` + am;
    if (R.investable <= 0) am += `<p class="dnote">扣掉目標已指派資金與已備妥的預備金後，目前沒有可配置金額；比例可作為之後每月投入的參考。</p>`;
    $("dAllocMsg").innerHTML = am;

    // 3. 結論卡
    renderVerdict(R, A, shorts, loss, accept);

    // 4. 每月現金流明細
    const row = (ic, bg, t, s, v, cls) => `<li class="${cls || ""}"><span class="ic" style="background:${bg}">${ic}</span><div class="main"><div class="t">${t}</div>${s ? `<div class="s">${s}</div>` : ""}</div><span class="v">${v}</span></li>`;
    const inBg = "color-mix(in srgb, var(--ok) 18%, transparent);color:var(--ok)", outBg = "color-mix(in srgb, var(--warn) 16%, transparent);color:var(--warn)";
    $("dFlow").innerHTML =
      row("＋", inBg, "稅後月薪", "已扣勞健保、勞退自提", `<span class="up">${signFmt(S.income)}</span>`) +
      (S.otherIncome ? row("＋", inBg, "其他收入", "年終、獎金攤到每月、副業", `<span class="up">${signFmt(S.otherIncome)}</span>`) : "") +
      row("−", outBg, "必要生活費", "伙食、固定成本、醫藥雜支", `<span class="dn">${signFmt(-R.essential3)}</span>`) +
      row("−", outBg, "彈性支出", "娛樂、旅遊、購物", `<span class="dn">${signFmt(-S.flexible)}</span>`) +
      (S.debtPay ? row("−", outBg, "債務還款", "房貸、車貸、學貸、信貸本息", `<span class="dn">${signFmt(-S.debtPay)}</span>`) : "") +
      row("＝", "var(--accent-soft);color:var(--accent)", "每月自由現金流", R.SR == null ? "" : "儲蓄率 " + pct(R.SR, 1), `<span class="${R.FCF < 0 ? "dn" : ""}">${fmt(R.FCF)}</span>`, "total");

    // 5. 目前持有（資產類別，占總資產）
    const holds = [["現金與存款", S.a_cash, "--c-cash"], ["股票", S.a_stock, "--c-stock"], ["債券", S.a_bond, "--c-bond"], ["黃金", S.a_gold, "--c-gold"],
      ["REITs", S.a_reit, "--c-reit"], ["不動產", S.a_re, "--c-re"], ["其他", S.a_other, "--c-other"]].filter((h) => h[1] > 0).sort((a, b) => b[1] - a[1]);
    $("dHold").innerHTML = holds.length ? holds.map(([n, v, c]) => {
      const p = R.assetsTotal > 0 ? v / R.assetsTotal : 0;
      return `<li><span class="ic" style="background:color-mix(in srgb, var(${c}) 22%, transparent);color:var(${c})">${n.slice(0, 1)}</span><div class="main"><div class="t">${n}</div><div class="pbar"><i style="width:${(p * 100).toFixed(1)}%;background:var(${c})"></i></div></div><span class="v">${pct(p, 1)}<div class="s" style="text-align:right">${fmtW(v)}</div></span></li>`;
    }).join("") + (R.liabTotal > 0 ? row("−", outBg, "負債合計", "淨資產 " + fmtW(R.NW), `<span class="dn">${signFmt(-R.liabTotal)}</span>`, "total") : "")
      : `<li class="empty">還沒有填資產，點「編輯」輸入。</li>`;

    // 6. 人生目標進度（每月可分配的錢能補到每月應存的幾成）
    const gs = R.goals.map((g, i) => ({ g, f: R.funding.items[i] })).sort((a, b) => a.g.years - b.g.years);
    $("dGoals").innerHTML = gs.length ? gs.map(({ g, f }) => {
      const rate = f && f.rate != null ? f.rate : 1;
      const tone = rate >= 1 ? "var(--ok)" : rate >= .5 ? "var(--gold)" : "var(--warn)";
      return `<li><span class="ic" style="background:var(--gold-soft);color:var(--gold)">${+g.years.toFixed(1)}<small style="font-size:.6rem">年</small></span><div class="main"><div class="t">${esc(g.name)}</div>` +
        `<div class="s">${S.age + Math.round(g.years)} 歲・需 ${fmtW(g.GT)}・每月應存 ${fmtW(g.c)}</div><div class="pbar"><i style="width:${Math.min(100, rate * 100).toFixed(0)}%;background:${tone}"></i></div></div>` +
        `<span class="v">${f && f.rate == null ? "已足" : pct(rate)}</span></li>`;
    }).join("") : `<li class="empty">還沒有人生目標，點「編輯」新增。</li>`;

    renderCustom(R);
  }

  /* ---------- 事件 ---------- */
  // 讀數字輸入（審查 H-2）：空白或還沒打完（如「-」）時不更新，保留上一個有效值；超出範圍時夾回範圍並標示欄位
  const readNum = (t, range) => {
    const raw = parseFloat(t.value);
    if (t.value.trim() === "" || !isFinite(raw)) { markInvalid(t); return null; }
    // 低於下限多半是還沒打完（如年齡打到「3」準備打「35」）：先不更新；超過上限才夾回上限
    if (raw < range[0]) { markInvalid(t); return null; }
    const v = Math.min(range[1], raw);
    if (v !== raw) markInvalid(t); else t.removeAttribute("aria-invalid");
    return v;
  };
  document.addEventListener("focusout", (e) => {
    // 離開欄位時，把空白或超出範圍的輸入改回目前實際採用的值
    const t = e.target;
    if (t.getAttribute && t.getAttribute("aria-invalid") === "true") { t.removeAttribute("aria-invalid"); fillValue(t); }
  });
  document.addEventListener("input", (e) => {
    const t = e.target;
    if (FIELD_IDS.includes(t.id)) { const v = readNum(t, RANGES[t.id]); if (v == null) return; if (t.id === "age" && Math.round(v) !== S.age) { jShiftGoals(Math.round(v) - S.age); renderGoals(); } S[t.id] = v; return update(); }
    if (t.id === "efMonths") { S.efMonths = num(t.value); return update(); }
    if (t.id === "efIncludeDebt") { S.efIncludeDebt = t.checked; return update(); }
    if (t.dataset.shock) { S.shocks[t.dataset.shock] = num(t.value); return update(); }
    if (t.id === "h_county") {
      S.housing.county = countyOf(t.value) ? t.value : "";
      const p = countyPrice();
      if (p != null) { S.housing.price = p; $("h_price").value = p; }
      if (syncHouseGoal()) { const gi = houseGoalIndex(S.goals), inp = $("g_cost_" + gi); if (inp) inp.value = S.goals[gi].cost; }
      return update();
    }
    if (t.id === "h_ratePlan") {
      const p = RATE_PLANS.find((x) => x.id === t.value);
      if (p) { S.housing.rate = p.rate; $("h_rate").value = p.rate; }
      return update();
    }
    if (t.id === "c_tier") { S.child.tier = Math.round(clampNum(t.value, [0, CHILD_TIERS.length - 1], 1)); return update(); }
    if (t.id === "c_years") { const v = readNum(t, CHILD_YEARS_RANGE); if (v == null) return; S.child.years = Math.round(v); return update(); }
    if (t.dataset.house) {
      const v = readNum(t, HOUSE_RANGES[t.dataset.house]); if (v == null) return;
      S.housing[t.dataset.house] = v;
      if (t.dataset.house === "price") { S.housing.county = ""; $("h_county").value = ""; }   // 自己改總價＝不再套用縣市均價
      if (t.dataset.house === "ping") { const p = countyPrice(); if (p != null) { S.housing.price = p; $("h_price").value = p; } }
      if ((t.dataset.house === "price" || t.dataset.house === "downPct" || t.dataset.house === "ping") && syncHouseGoal()) {
        const gi = houseGoalIndex(S.goals), inp = $("g_cost_" + gi); if (inp) inp.value = S.goals[gi].cost;
      }
      return update();
    }
    if (t.id === "inflation1") { const v = readNum(t, RANGES.inflation); if (v == null) return; S.inflation = v; return update(); }
    if (t.id === "projContrib") { S.projContribution = num(t.value); return update(); }
    if (t.id === "projReturn") { S.annualReturn = num(t.value); return update(); }
    const row = t.closest(".goal");
    if (row && t.dataset.k) {
      const g = S.goals[+row.dataset.i];
      if (t.dataset.k === "name") g.name = t.value;
      else { const v = readNum(t, GOAL_RANGES[t.dataset.k]); if (v == null) return; g[t.dataset.k] = v; if (t.dataset.k === "years") jOnGoalYears(g); }
      return update();
    }
    if (t.type === "radio") { S.answers[t.name] = +t.value; S.pick = null; return update(); }
  });
  document.addEventListener("change", (e) => { if (e.target.id === "efIncludeDebt") { S.efIncludeDebt = e.target.checked; update(); } });
  document.addEventListener("click", (e) => {
    const t = e.target.closest("button"); if (!t) return;
    if (t.dataset.del != null) { const gone = S.goals.splice(+t.dataset.del, 1)[0]; jOnGoalDeleted(gone); renderGoals(); update(); }
    else if (t.dataset.up != null || t.dataset.down != null) {
      const i = +(t.dataset.up != null ? t.dataset.up : t.dataset.down), j = t.dataset.up != null ? i - 1 : i + 1;
      if (j >= 0 && j < S.goals.length) { [S.goals[i], S.goals[j]] = [S.goals[j], S.goals[i]]; renderGoals(); update(); }
    }
    else if (t.id === "projFollow") { S.projContribution = null; update(); }
    else if (t.id === "inflationAvg") { S.inflation = LIFE_STATS.cpi5; update(); }
    else if (t.dataset.preset != null) { const p = GOAL_PRESETS[+t.dataset.preset]; S.goals.push({ name: p.name, cost: p.cost, years: p.years, assigned: 0, kind: p.kind }); renderGoals(); enterLastGoal(); update(); }
    else if (t.id === "addChildGoal") {
      const cost = childCost(S.child.tier).total, gi = goalIndexOf(S.goals, "child");
      if (gi >= 0) { S.goals[gi].cost = cost; S.goals[gi].years = S.child.years; renderGoals(); }
      else { S.goals.push({ name: CHILD_GOAL_NAME, cost, years: S.child.years, assigned: 0, kind: "child" }); renderGoals(); enterLastGoal(); }
      update();
    }
    else if (t.id === "addGoal") { S.goals.push({ name: "新目標", cost: 500000, years: 5, assigned: 0, kind: "custom" }); renderGoals(); enterLastGoal(); update(); }
    else if (t.dataset.level != null) { const lv = +t.dataset.level; S.pick = lv === compute().rec ? null : lv; update(); }
    else if (t.dataset.step) { toggleEditor(+t.dataset.step); }   // 頂部分頁：展開／收起編輯面板
    else if (t.dataset.go) { go(+t.dataset.go); }
    else if (t.id === "resetBtn") { const done = S.journey.answered; S = clone(DEFAULTS); S.journey.answered = done; CUSTOM = { on: false, w: null }; saveCustom(); fillInputs(); update(); }   // 保留「已玩完旅程」，進階調整不會被鎖回去
  });

  function go(n, fromHash, noScroll) {
    document.querySelectorAll("nav.steps button").forEach((b) => b.setAttribute("aria-selected", String(+b.dataset.step === n)));
    for (let i = 1; i <= 4; i++) $("step" + i).hidden = i !== n;
    enterPanels(n);
    markSteps(n);
    if (!fromHash) { try { history.replaceState(null, "", "#step" + n); } catch (e) {} }
    // 切換步驟時重播圖表進場動畫
    requestAnimationFrame(() => {
      const map = { 1: ["cf", "goal", "fund", "age"], 2: ["asset", "bs"], 3: ["riskBar", "radar"], 4: ["alloc", "compare", "stress", "proj"] };
      map[n].forEach((k) => { const c = charts[k]; c.resize(); if (!reduce) { c.reset(); c.update(); } });
    });
    if (!fromHash && !noScroll && !$("editor").hidden) { const ed = $("editor"); if (ed.getBoundingClientRect().top < 0 && !isPhone()) ed.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); }
  }

  // 主題切換時重新套色
  const refreshTheme = () => { chartDefaults(); Object.values(charts).forEach((c) => {
    ["x", "y", "r"].forEach((ax) => { const s = c.options.scales && c.options.scales[ax]; if (s) { if (s.grid) s.grid.color = css("--line"); if (s.angleLines) s.angleLines.color = css("--line"); s.ticks = Object.assign(s.ticks || {}, { color: css("--muted") }); } });
    if (c.options.plugins.legend.labels) c.options.plugins.legend.labels.color = css("--muted");
  }); update(); };
  if (window.matchMedia) window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", refreshTheme);
  new MutationObserver(refreshTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  /* ---------- 動態展示首頁 ---------- */
  // 數字一律用預設範例（DEFAULTS）即時計算，與工具的範例一致；捲動進度驅動 anime.js 時間軸（tl.seek），往回捲會倒播。
  // 不能動畫時（CDN 失敗或偏好減少動態）不建時間軸，畫面直接是每一幕的最後狀態。
  const IC = { stock: "#6E9CD0", bond: "#7DBA88", gold: "#E0BC4E", reit: "#D98B68", cash: "#A0B3B6", accent: "#5BE3B0", warn: "#E68B63", line: "#22313A", muted: "#8FA3A6" };
  const clamp01 = (x) => Math.max(0, Math.min(1, x));
  const easeIO = (x) => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  const sceneP = (el) => { const r = el.getBoundingClientRect(), span = r.height - window.innerHeight; return span <= 0 ? (r.top <= 0 ? 1 : 0) : clamp01(-r.top / span); };
  const introScenes = [];
  const introNums = { fcf: 0, nw: 0 };
  let introR = null, orbM = 0, introNarrow = null;
  const introW = () => window.innerWidth < 640 ? 400 : 720;   // 窄螢幕用較窄的 viewBox，SVG 文字才不會縮得太小

  // 開場線框球：Canvas 2D 自己做投影（不另載 3D 函式庫）；之後若改用 Three.js，只要換掉 drawOrb
  function drawOrb(t) {
    const cv = $("orb"); if (!cv || !cv.getContext) return;
    const W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const ctx = cv.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    const m = easeIO(orbM), R = Math.min(W, H) * (W < 640 ? .4 : .32), cx = W / 2, cy = H / 2;
    const ay = t * .00022, tilt = .42 * (1 - m), ca = Math.cos(ay), sa = Math.sin(ay), ct = Math.cos(tilt), st = Math.sin(tilt);
    const rot = (x, y, z) => { const x1 = x * ca + z * sa, z1 = -x * sa + z * ca; return [x1, y * ct - z1 * st, y * st + z1 * ct]; };
    const proj = (p) => { const k = 1 / (1 - p[2] / (R * 4.5)); return [cx + p[0] * k, cy + p[1] * k, p[2]]; };
    ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
    const seg = (pts, color, base, width) => {
      ctx.strokeStyle = color; ctx.lineWidth = width;
      for (let j = 0; j < pts.length - 1; j++) {
        const a = pts[j], b = pts[j + 1], z = (a[2] + b[2]) / 2;
        ctx.globalAlpha = base * (.18 + .82 * clamp01((z / R + 1) / 2));
        ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      }
    };
    // 經線：展開成圓環時淡出
    if (m < .98) for (let k = 0; k < 10; k++) {
      const th = k / 10 * Math.PI, pts = [];
      for (let j = 0; j <= 48; j++) { const ph = -Math.PI / 2 + j / 48 * Math.PI; pts.push(proj(rot(R * Math.cos(ph) * Math.cos(th), R * Math.sin(ph), R * Math.cos(ph) * Math.sin(th)))); }
      seg(pts, IC.accent, .38 * (1 - m), 1);
    }
    // 五條彩色緯線 → 捲動時攤平成五圈配置圓環
    const cols = [IC.stock, IC.bond, IC.gold, IC.reit, IC.cash], lats = [-.95, -.48, 0, .48, .95];
    cols.forEach((col, i) => {
      const lat = lats[i], ri = R * (.4 + .14 * i), spin = ay * (i % 2 ? .8 : -.8), pts = [];
      for (let j = 0; j <= 96; j++) {
        const a = j / 96 * Math.PI * 2, s = rot(R * Math.cos(lat) * Math.cos(a), R * Math.sin(lat), R * Math.cos(lat) * Math.sin(a));
        const b = a + spin, g = [ri * Math.cos(b), ri * Math.sin(b), 0];
        pts.push(proj([s[0] + (g[0] - s[0]) * m, s[1] + (g[1] - s[1]) * m, s[2] + (g[2] - s[2]) * m]));
      }
      seg(pts, col, .95, 1.6 + m * 1.6);
      ctx.fillStyle = col;
      for (let j = 0; j < 96; j += 8) { ctx.globalAlpha = .9; ctx.fillRect(pts[j][0] - 1.2, pts[j][1] - 1.2, 2.4, 2.4); }
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  }
  let orbRun = false;
  const orbVisible = () => { if ($("intro").classList.contains("is-3d")) return false; const r = $("sc0").getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; };   // 3D 版接手後 2D 球停止繪製
  function orbTick(t) { if (!orbVisible()) { orbRun = false; return; } drawOrb(t); requestAnimationFrame(orbTick); }
  function orbWake() { if (reduce) return; if (!orbRun && orbVisible()) { orbRun = true; requestAnimationFrame(orbTick); } }

  // 各幕 SVG：以預設範例的計算結果產生（不能動畫時，這就是最後畫面）
  function buildGoalsSvg(R) {
    const W = introW(), goals = R.goals.slice(0, 4), maxY = Math.max(10, ...goals.map((g) => g.years)), x0 = 30, x1 = W - 30;
    const gx = (y) => x0 + y / maxY * (x1 - x0), cols = [IC.gold, IC.bond, IC.stock, IC.reit];
    let s = `<line class="g-axis" x1="${x0}" y1="128" x2="${x1}" y2="128" stroke="${IC.muted}" stroke-width="2" stroke-linecap="round"/>` +
      `<text class="muted" x="${x0}" y="160" font-size="13">${DEFAULTS.age} 歲・今天</text>`;
    goals.forEach((g, i) => {
      const x = gx(g.years), anchor = x > W - 100 ? "end" : x < 90 ? "start" : "middle", up = i % 2 === 0;
      const ty = up ? 58 : 190, sy1 = up ? 92 : 140, sy2 = up ? 118 : 170;
      s += `<g class="g-node"><line class="g-stem" x1="${x}" y1="${sy1}" x2="${x}" y2="${sy2}" stroke="${cols[i]}" stroke-width="1.5" stroke-dasharray="3 3"/>` +
        `<circle class="pop" cx="${x}" cy="128" r="9" fill="${cols[i]}"/>` +
        `<text class="g-label" x="${x}" y="${ty}" font-size="15" font-weight="700" text-anchor="${anchor}">${esc(g.name)}</text>` +
        `<text class="g-label muted num" x="${x}" y="${ty + 20}" font-size="13" text-anchor="${anchor}">${g.years} 年後・約 ${fmtW(g.GT)}</text></g>`;
    });
    $("vizGoals").setAttribute("viewBox", `0 0 ${W} 220`);
    $("vizGoals").innerHTML = s;
  }
  function buildCashSvg(R) {
    const Y = Math.max(1, R.Y), parts = [["生活費", R.E, IC.cash], ["貸款還款", DEFAULTS.debtPay, IC.warn], ["每月可存", Math.max(0, R.FCF), IC.accent]];
    const W = introW(), X0 = 30, Wt = W - 60, gap = 8, avail = Wt - gap * (parts.length - 1);
    let s = `<rect class="c-top grow-x" x="${X0}" y="16" width="${Wt}" height="34" rx="6" fill="#2A3B44"/>` +
      `<text class="c-lab" x="${X0 + 12}" y="38" font-size="14" font-weight="700">收入 <tspan class="num">${fmt(R.Y)}</tspan></text>`;
    let tx = X0, bx = X0, flows = "", bars = "", labs = "";
    parts.forEach(([name, v, col]) => {
      const tw = v / Y * Wt, bw = v / Y * avail;
      flows += `<polygon class="c-flow" points="${tx},50 ${tx + tw},50 ${bx + bw},116 ${bx},116" fill="${col}" opacity=".22"/>`;
      bars += `<rect class="c-bar grow-x" x="${bx}" y="116" width="${Math.max(2, bw)}" height="34" rx="6" fill="${col}"/>`;
      const lx = bx + bw / 2, anchor = bw < 90 ? (bx + bw > W - 40 ? "end" : "middle") : "middle";
      labs += `<text class="c-lab" x="${lx}" y="172" font-size="13" font-weight="700" text-anchor="${anchor}">${name}</text>` +
        `<text class="c-lab muted num" x="${lx}" y="191" font-size="12.5" text-anchor="${anchor}">${fmtW(v)}</text>`;
      tx += tw; bx += bw + gap;
    });
    $("vizCash").setAttribute("viewBox", `0 0 ${W} 200`);
    $("vizCash").innerHTML = s + flows + bars + labs;
  }
  function buildBalanceSvg(R) {
    const assets = [["現金與存款", DEFAULTS.a_cash, IC.cash], ["股票", DEFAULTS.a_stock, IC.stock], ["債券", DEFAULTS.a_bond, IC.bond], ["黃金", DEFAULTS.a_gold, IC.gold], ["REITs", DEFAULTS.a_reit, IC.reit], ["不動產", DEFAULTS.a_re, "#A593CA"], ["其他", DEFAULTS.a_other, "#8C9189"]].filter((a) => a[1] > 0);
    const W = introW(), nar = W < 700, cw = nar ? 112 : 150, xs = nar ? [18, 144, 270] : [120, 300, 480], base = 150, k = 118 / Math.max(1, R.assetsTotal, R.liabTotal);
    let s = `<line x1="${xs[0] - 10}" y1="${base}" x2="${xs[2] + cw + 10}" y2="${base}" stroke="${IC.muted}" stroke-width="1.5"/>`, y = base;
    assets.forEach(([name, v, col]) => {
      const h = v * k; y -= h;
      s += `<g class="b-asset"><rect class="grow" x="${xs[0]}" y="${y}" width="${cw}" height="${h}" fill="${col}" stroke="#070B0D" stroke-width="2"/>` +
        (h > 30 ? `<text x="${xs[0] + cw / 2}" y="${y + h / 2 + 5}" font-size="13" font-weight="700" text-anchor="middle" fill="#070B0D" style="fill:#070B0D">${name} ${fmtW(v)}</text>` : "") + `</g>`;
    });
    const lh = R.liabTotal * k, nh = Math.max(0, R.NW) * k;
    s += `<text class="b-title" x="${xs[0] + cw / 2}" y="${y - 10}" font-size="14" font-weight="700" text-anchor="middle">資產 ${fmtW(R.assetsTotal)}</text>`;
    s += `<rect class="b-liab grow-down" x="${xs[1]}" y="${base}" width="${cw}" height="${Math.max(2, lh)}" fill="${IC.warn}"/>` +
      `<text class="b-title" x="${xs[1] + cw / 2}" y="${base + lh + 20}" font-size="14" font-weight="700" text-anchor="middle">負債 −${fmtW(R.liabTotal)}</text>`;
    s += `<rect class="b-nw grow" x="${xs[2]}" y="${base - nh}" width="${cw}" height="${nh}" fill="${IC.accent}"/>` +
      `<text class="b-title" x="${xs[2] + cw / 2}" y="${base - nh - 10}" font-size="14" font-weight="700" text-anchor="middle">淨資產 ${fmtW(R.NW)}</text>`;
    $("vizBalance").setAttribute("viewBox", `0 0 ${W} 230`);
    $("vizBalance").innerHTML = s;
  }
  function buildAllocSvg(R) {
    const M = MODELS[R.rec], c = 160, r = 112, items = ASSETS.filter((a) => M.w[a.key] > 0);
    const pt = (deg, rr) => [c + rr * Math.cos(deg * Math.PI / 180), c + rr * Math.sin(deg * Math.PI / 180)];
    let s = `<circle cx="${c}" cy="${c}" r="${r}" fill="none" stroke="${IC.line}" stroke-width="22"/>`, a0 = -90, dots = "";
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    items.forEach((a) => {
      const span = M.w[a.key] / 100 * 360, a1 = a0 + span, g = Math.min(2, span / 4);
      const p1 = pt(a0 + g, r), p2 = pt(a1 - g, r);
      s += `<path class="a-arc" d="M ${p1[0].toFixed(2)} ${p1[1].toFixed(2)} A ${r} ${r} 0 ${span - 2 * g > 180 ? 1 : 0} 1 ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}" fill="none" stroke="${IC[a.key]}" stroke-width="22"/>`;
      const n = Math.max(2, Math.round(M.w[a.key] / 100 * 48));
      for (let i = 0; i < n; i++) {
        const p = pt(a0 + (i + .5) / n * span, r);
        dots += `<circle class="a-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="${IC[a.key]}" data-dx="${((rnd() - .5) * 360).toFixed(0)}" data-dy="${((rnd() - .5) * 360).toFixed(0)}" opacity="0"/>`;
      }
      a0 = a1;
    });
    s += dots + `<text class="a-center" x="${c}" y="${c - 2}" font-size="22" font-weight="700" text-anchor="middle">${M.name}</text>` +
      `<text class="a-center muted" x="${c}" y="${c + 22}" font-size="13" text-anchor="middle">範例組合</text>`;
    $("vizAlloc").innerHTML = s;
    $("allocLegend").innerHTML = items.map((a) => `<li class="a-leg"><span class="dot" style="background:${IC[a.key]}"></span>${a.name}<span class="pct">${M.w[a.key]}%</span></li>`).join("");
  }

  // 每一幕一條時間軸；scroll 時依進度 seek
  function buildIntroTimelines() {
    const TL = () => anime.createTimeline({ autoplay: false, defaults: { ease: "outQuad", duration: 600 } });
    const draw = (sel) => anime.svg.createDrawable(sel);
    // 01 人生目標
    let tl = TL();
    tl.add(draw("#vizGoals .g-axis"), { draw: ["0 0", "0 1"], duration: 900, ease: "inOutQuad" });
    document.querySelectorAll("#vizGoals .g-node").forEach((g) => {
      tl.add(g.querySelector("circle"), { scale: [0, 1], ease: "outBack(2)", duration: 450 }, "-=150")
        .add(draw(g.querySelector(".g-stem")), { draw: ["0 0", "0 1"], duration: 300 }, "-=200")
        .add(g.querySelectorAll(".g-label"), { opacity: [0, 1], translateY: [8, 0], duration: 400, delay: anime.stagger(80) }, "-=150");
    });
    introScenes.push({ el: $("sc1"), tl });
    // 02 現金流
    tl = TL();
    tl.add("#vizCash .c-top", { scaleX: [0, 1], duration: 700, ease: "inOutQuad" })
      .add("#vizCash .c-flow", { opacity: [0, .22], duration: 500, delay: anime.stagger(120) }, "-=100")
      .add("#vizCash .c-bar", { scaleX: [0, 1], duration: 600, delay: anime.stagger(140) }, "-=400")
      .add("#vizCash .c-lab", { opacity: [0, 1], duration: 400, delay: anime.stagger(40) }, "-=300")
      .add(introNums, { fcf: [0, introR.FCF], duration: 1200, ease: "outQuart" }, 250);
    introScenes.push({ el: $("sc2"), tl, after: () => { $("numFcf").textContent = fmt(introNums.fcf); } });
    // 03 資產負債
    tl = TL();
    tl.add("#vizBalance .b-asset rect", { scaleY: [0, 1], duration: 500, delay: anime.stagger(150) })
      .add("#vizBalance .b-liab", { scaleY: [0, 1], duration: 450 }, "-=100")
      .add("#vizBalance .b-nw", { scaleY: [0, 1], duration: 650, ease: "outBack(1.4)" }, "+=100")
      .add("#vizBalance text", { opacity: [0, 1], duration: 400, delay: anime.stagger(60) }, "-=500")
      .add(introNums, { nw: [0, introR.NW], duration: 1300, ease: "outQuart" }, 200);
    introScenes.push({ el: $("sc3"), tl, after: () => { $("numNw").textContent = fmt(introNums.nw); } });
    // 04 配置：散開的粒子聚成圓環，圓弧畫出後粒子淡出
    tl = TL();
    const dots = [...document.querySelectorAll("#vizAlloc .a-dot")];
    tl.add(dots, { translateX: (el) => [+el.dataset.dx, 0], translateY: (el) => [+el.dataset.dy, 0], opacity: [0, 1], duration: 900, delay: anime.stagger(12), ease: "outCubic" })
      .add(draw("#vizAlloc .a-arc"), { draw: ["0 0", "0 1"], duration: 500, delay: anime.stagger(160), ease: "inOutQuad" }, "-=200")
      .add(dots, { opacity: [1, 0], duration: 400 }, "-=500")
      .add("#vizAlloc .a-center", { opacity: [0, 1], translateY: [6, 0], duration: 400 }, "-=300")
      .add(".a-leg", { opacity: [0, 1], translateX: [-10, 0], duration: 350, delay: anime.stagger(90) }, 300);   // 圖例早一點出現（3D 版沒有 SVG 圓環時才不會空著）
    introScenes.push({ el: $("sc4"), tl });
  }

  let introTick = false;
  function renderIntro() {
    introTick = false;
    // 「略過介紹」只跳到最後一幕 #sc5（那裡有「開始遊戲／直接填表」）：最後一幕進到畫面一半、或已離開介紹區就隱藏（2026-12-21）
    $("introSkip").hidden = $("sc5").getBoundingClientRect().top < window.innerHeight * .5;
    if (reduce || !animOK()) return;
    const p0 = sceneP($("sc0"));
    orbM = clamp01((p0 - .08) / .6);
    const fade = clamp01((p0 - .3) / .4), copy = $("heroCopy");
    copy.style.opacity = String(1 - fade); copy.style.transform = `translateY(${-40 * fade}px)`;
    document.querySelector("#sc0 .scroll-hint").style.opacity = String(1 - clamp01(p0 / .12));
    introScenes.forEach((s) => { s.tl.seek(clamp01((sceneP(s.el) - .02) / .62) * s.tl.duration); if (s.after) s.after(); });
    orbWake();
  }
  const onIntroScroll = () => { if (!introTick) { introTick = true; requestAnimationFrame(renderIntro); } };

  // 產生各幕 SVG 與時間軸；螢幕寬度跨過 640px 時重建
  function buildIntroScenes() {
    introNarrow = window.innerWidth < 640;
    introScenes.length = 0;
    buildGoalsSvg(introR); buildCashSvg(introR); buildBalanceSvg(introR); buildAllocSvg(introR);
    document.querySelectorAll("#vizAlloc .a-dot").forEach((d) => d.setAttribute("opacity", "0"));
    if (reduce || !animOK()) return;
    try { buildIntroTimelines(); }
    catch (e) {   // 時間軸建立失敗：清掉已套用的起始樣式，退回靜態畫面
      introScenes.length = 0;
      document.querySelectorAll("#intro svg *, .a-leg").forEach((el) => { el.style.opacity = ""; el.style.transform = ""; });
    }
  }
  function initIntro() {
    introR = compute(clone(DEFAULTS));
    $("numFcf").textContent = fmt(introR.FCF); $("numNw").textContent = fmt(introR.NW);
    // 交給 3D 粒子模組（下方 type="module"）的範例數字：只含預設範例，不含使用者輸入
    const M0 = MODELS[introR.rec], W = 10000;
    window.AAL_INTRO = Object.freeze({
      reduce,
      goals: introR.goals.slice(0, 4).map((g) => ({ years: g.years, amt: g.GT / W })),
      income: introR.Y, living: introR.E, debt: DEFAULTS.debtPay, fcf: introR.FCF,
      assets: [["cash", DEFAULTS.a_cash], ["stock", DEFAULTS.a_stock], ["bond", DEFAULTS.a_bond], ["gold", DEFAULTS.a_gold], ["reit", DEFAULTS.a_reit]]
        .filter((a) => a[1] > 0).map(([c, v]) => ({ c, v: v / W })),
      liab: introR.liabTotal / W, nw: introR.NW / W,
      alloc: ASSETS.map((a) => [a.key, M0.w[a.key]]).filter((a) => a[1] > 0)
    });
    buildIntroScenes();
    drawOrb(0);
    document.addEventListener("click", (e) => {
      const b = e.target.closest && e.target.closest("[data-intro-go]"); if (!b) return;
      const t = $(b.dataset.introGo); if (t) t.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
    });
    window.addEventListener("scroll", onIntroScroll, { passive: true });
    window.addEventListener("resize", () => { if (reduce) drawOrb(0); if ((window.innerWidth < 640) !== introNarrow) buildIntroScenes(); onIntroScroll(); });
    if (/^#step[1-4]$/.test(location.hash)) $("tool").scrollIntoView();   // 從工具步驟的連結進來時直接到工具
    renderIntro(); orbWake();
  }

  /* ---------- 人生旅程模式（計畫書 v0.4 §8；卡片 0–7、9、10） ---------- */
  // 卡片 8（隨機事件，§8.5）下一個里程碑再做。
  const J_CHAR = { m: "william", f: "vivian", x: "alex" };
  const J_CARDS = [
    { k: 0, t: "出發", icon: "01-signpost", art: "01-first-job" },
    { k: 1, t: "整理行囊", icon: "02-briefcase-cash", art: "02-savings" },
    { k: 2, t: "每月開銷", icon: "03-calculator-receipt", art: "03-budget" },
    { k: 3, t: "雨天基金", icon: "04-piggy-umbrella", art: "04-emergency-fund" },
    { k: 4, t: "結婚", icon: "05-ring", art: "05-marriage" },
    { k: 5, t: "第一個孩子", icon: "06-stroller", art: "06-baby" },
    { k: 6, t: "買房或租屋", icon: "07-house-key", art: "07-home" },
    { k: 7, t: "市場風暴", icon: "08-storm-crash", art: "08-market-drop" },
    { k: 9, t: "退休", icon: "09-rocking-chair", art: "09-retirement" },
    { k: 10, t: "人生結算", icon: "10-finish-flag", art: "08-thumbs-up" }
  ];
  const J_MANAGED = ["wedding", "child", "edu", "house", "retire"];   // 由遊戲關卡管理的目標類型
  const J_EDU_DEFAULT = 1000000, J_RETIRE_DEFAULT = 5000000;         // 沿用現有範例（§8.2 待決 3：教學假設）
  const jIdx = (k) => J_CARDS.findIndex((c) => c.k === k);
  const jCur = () => {
    const st = S.journey.step;
    if (st === "skipped") return 0;
    if (J_CARDS.some((c) => c.k === st)) return st;
    const before = J_CARDS.filter((c) => c.k <= st);                 // 沒有這張卡（例如卡片 8 還沒做）→ 退回前一張
    return before.length ? before[before.length - 1].k : 0;
  };
  const jChar = () => J_CHAR[S.gender] || J_CHAR.x;
  const jImg = (dir, name) => "img/" + dir + "/" + name + ".webp";

  // 遊戲建立的目標以 src＋kind 辨認（§8.6）
  function jGoal(src, kind) { return S.goals.findIndex((g) => g.src === src && g.kind === kind); }
  function jUpsert(src, kind, name, cost, years) {
    const i = jGoal(src, kind);
    if (!(cost > 0)) { if (i >= 0) S.goals.splice(i, 1); return; }
    const y = Math.max(0, Math.round(years));
    if (i >= 0) Object.assign(S.goals[i], { cost: Math.round(cost), years: y });
    else S.goals.push({ name, cost: Math.round(cost), years: y, assigned: 0, kind, src });
  }
  function jRemove(pred) { for (let i = S.goals.length - 1; i >= 0; i--) if (pred(S.goals[i])) S.goals.splice(i, 1); }
  // 開始旅程時，移除範例或表單裡、由遊戲關卡管理類型但不是遊戲建立的目標，避免重複
  function jBegin() { if (!S.goals.some((g) => g.src)) jRemove((g) => J_MANAGED.includes(g.kind) && !g.src); }
  function jCommit() { renderGoals(); fillInputs(); update(); }

  // 事件年齡（現在年齡＋目標年數）
  const jAgeOf = (src, kind) => { const i = jGoal(src, kind); return i >= 0 ? S.age + S.goals[i].years : null; };

  /* ---- 小元件 ---- */
  const jBtn = (act, v, label, on, extra = "") => '<button type="button" data-jact="' + act + '" data-v="' + esc(String(v)) + '" aria-pressed="' + (on ? "true" : "false") + '"' + extra + '>' + label + '</button>';
  const jNum = (field, val, opt = {}) => '<input type="number" inputmode="numeric" data-jnum="' + field + '" value="' + (val == null ? "" : val) + '"' +
    (opt.min != null ? ' min="' + opt.min + '"' : "") + (opt.max != null ? ' max="' + opt.max + '"' : "") + ' step="' + (opt.step || 1) + '" aria-label="' + esc(opt.label || "") + '">';
  const jQ = (label, body, note = "") => '<div class="j-q"><span class="j-ql">' + label + '</span><div class="j-opts">' + body + '</div>' + (note ? '<p class="j-note">' + note + '</p>' : "") + '</div>';
  // 金額快速選項：值以「元」寫入；萬元顯示
  const jMoneyQ = (label, field, cur, opts, unitW = false) => jQ(label,
    opts.map((v) => jBtn("set", field + "=" + v, unitW ? (v / 10000) + " 萬" : v.toLocaleString("zh-TW"), cur === v)).join("") +
    jNum(field + (unitW ? ":w" : ""), unitW ? cur / 10000 : cur, { min: 0, label: label + (unitW ? "（萬元）" : "（元）") }) + (unitW ? '<span class="muted small">萬元</span>' : '<span class="muted small">元</span>'));
  const jAnsQ = (label, qid, list) => jQ(label, list.find((q) => q.id === qid).o.map((o, i) => jBtn("ans", qid + "=" + i, o, S.answers[qid] === i)).join(""));

  /* ---- 卡片內容 ---- */
  function jCardBody(k) {
    const d = lifeDefaults(S.gender), J = S.journey, age = S.age;
    if (k === 0) return '<h2>出發</h2><p class="muted">先認識一下你。性別只用來挑預設年齡（官方統計分男女公布），不會影響任何金額。</p>' +
      jQ("性別", [["m", "男"], ["f", "女"], ["x", "不想透露"]].map(([v, l]) => jBtn("gender", v, l, S.gender === v)).join("")) +
      jQ("現在幾歲", [25, 30, 35, 40].map((v) => jBtn("set", "age=" + v, v + " 歲", age === v)).join("") + jNum("age", age, { min: 18, max: 70, label: "現在幾歲" })) +
      jMoneyQ("每月稅後薪資", "income", S.income, [35000, 45000, 58000, 75000]) +
      jMoneyQ("每月其他收入（年終獎金攤到每月、副業）", "otherIncome", S.otherIncome, [0, 2000, 4000, 8000]) +
      jAnsQ("收入穩定度", "c2", CAP_QS);
    if (k === 1) return '<h2>整理行囊</h2><p class="muted">你現在有多少錢、欠多少錢？大概的數字就好。</p>' +
      jMoneyQ("現金與存款", "a_cash", S.a_cash, [100000, 300000, 450000, 1000000], true) +
      jMoneyQ("股票、ETF", "a_stock", S.a_stock, [0, 100000, 300000, 800000], true) +
      '<div class="j-q"><span class="j-ql">負債（沒有就填 0）</span><div class="j-row">' +
      [["l_mortgage", "房貸"], ["l_student", "學貸"], ["l_credit", "信貸"], ["l_card", "卡債"]].map(([f, l]) => '<div><label>' + l + '（萬元）</label>' + jNum(f + ":w", S[f] / 10000, { min: 0, step: 0.1, label: l + "（萬元）" }) + '</div>').join("") + '</div></div>' +
      '<details class="j-q"><summary>其他資產（債券、黃金、REITs、不動產）</summary><div class="j-row" style="margin-top:8px">' +
      [["a_bond", "債券"], ["a_gold", "黃金"], ["a_reit", "REITs"], ["a_re", "不動產"], ["a_other", "其他"]].map(([f, l]) => '<div><label>' + l + '（萬元）</label>' + jNum(f + ":w", S[f] / 10000, { min: 0, step: 0.1, label: l + "（萬元）" }) + '</div>').join("") + '</div></details>' +
      jAnsQ("投資經驗", "w2", WILL_QS);
    if (k === 2) return '<h2>每月開銷</h2><p class="muted">一個月大概花多少？貸款本息另外填，不算在支出裡。</p>' +
      '<div class="j-q"><div class="j-row">' + [["food", "伙食"], ["fixed", "固定成本（房租、水電、交通、保險）"], ["medical", "醫藥雜支"], ["flexible", "彈性支出（娛樂、購物）"], ["debtPay", "每月貸款本息"]]
        .map(([f, l]) => '<div><label>' + l + '（元）</label>' + jNum(f, S[f], { min: 0, step: 500, label: l }) + '</div>').join("") + '</div></div>' +
      '<p class="j-note" id="jFcfNote"></p>';
    if (k === 3) return '<h2>雨天基金</h2><p class="muted">萬一收入中斷，預備金要撐幾個月？（月數的口徑仍在查證中，可以自己決定）</p>' +
      jQ("要撐幾個月", [3, 6, 9, 12].map((v) => jBtn("set", "efMonths=" + v, v + " 個月", S.efMonths === v)).join("")) +
      jMoneyQ("一次性備用金（看病、修車）", "efBuffer", S.efBuffer, [0, 20000, 50000, 100000]) +
      jQ("每月貸款本息也要算進預備金嗎", jBtn("efDebt", 1, "要", S.efIncludeDebt) + jBtn("efDebt", 0, "不用", !S.efIncludeDebt)) +
      '<p class="j-note" id="jEfNote"></p>';
    if (k === 4) {
      const late = age >= d.marry;
      const choice = J.marry;
      let h = '<h2>結婚</h2>' + jQ(late ? "你已經結婚了嗎？" : "你打算結婚嗎？",
        late ? jBtn("marry", "done", "已經結婚", choice === "done") + jBtn("marry", "yes", "還沒，但打算結婚", choice === "yes") + jBtn("marry", "no", "還沒，也不打算", choice === "no")
             : jBtn("marry", "yes", "打算結婚", choice === "yes") + jBtn("marry", "no", "不打算", choice === "no") + jBtn("marry", "done", "已經結婚", choice === "done"));
      if (choice === "yes") {
        const mAge = J.marryAge || jAgeOf("marry", "wedding") || Math.max(late ? age + 1 : d.marry, age + 1);
        const gi = jGoal("marry", "wedding"), cost = gi >= 0 ? S.goals[gi].cost : 0;
        h += jQ("預計幾歲結婚", jNum("j_marryAge", mAge, { min: age + 1, max: 70, label: "預計幾歲結婚" }) + '<span class="muted small">歲</span>',
          "預設是" + ({ m: "男性", f: "女性", x: "男女" }[S.gender] || "") + "近五年平均初婚年齡（內政部，" + LIFE_STATS.marryAge[S.gender in LIFE_STATS.marryAge ? S.gender : "x"] + " 歲）。") +
          '<div class="j-q"><span class="j-ql">婚禮與成家花費</span><div class="j-range"><input type="range" min="0" max="3000000" step="50000" value="' + cost + '" data-jrange="weddingCost" aria-label="婚禮與成家花費"><output id="jWedOut">' + fmtW(cost) + '</output></div>' +
          '<p class="j-note">每個人不一樣，依你的規劃拉動；停在 0 就不新增目標。超過 300 萬請到細節調整自己輸入。</p></div>';
      } else if (choice === "done") h += '<p class="j-note">已經發生的事不新增目標；不計入伴侶收入。</p>';
      return h;
    }
    if (k === 5) {
      const marryAge = J.marry === "yes" ? (J.marryAge || jAgeOf("marry", "wedding")) : null;
      const dflt = Math.max(d.child, marryAge || 0);
      const late = age >= dflt && J.marry !== "yes";
      const ch = J.child;
      let h = '<h2>第一個孩子</h2>' + jQ(late ? "你已經有孩子了嗎？" : "你打算生孩子嗎？",
        late ? jBtn("child", "done", "已經有孩子", ch === "done") + jBtn("child", "yes", "還沒，但打算生", ch === "yes") + jBtn("child", "no", "還沒，也不打算", ch === "no")
             : jBtn("child", "yes", "打算生", ch === "yes") + jBtn("child", "no", "不打算", ch === "no") + jBtn("child", "done", "已經有孩子", ch === "done"));
      if (ch === "yes") {
        const eduI = jGoal("child", "edu");
        h += jQ("預計幾歲迎接孩子", jNum("j_childAge", J.childAge, { min: age + 1, max: 70, label: "預計幾歲迎接孩子" }) + '<span class="muted small">歲</span>',
          "預設是生母生第一胎近五年平均年齡（內政部，" + LIFE_STATS.firstChildMother + " 歲），且不早於結婚年齡。") +
          jQ("學齡前（0–5 歲）花費程度", CHILD_TIERS.map((t, i) => jBtn("tier", i, t.label.split("：")[0], S.child.tier === i, ' title="' + esc(t.label) + '"')).join(""),
            "每月約 " + fmtW(CHILD_TIERS[S.child.tier].m02) + "（0–2 歲）、" + fmtW(CHILD_TIERS[S.child.tier].m35) + "（3–5 歲），合計 " + fmtW(childCost(S.child.tier).total) + "；依 PTT、Dcard 家長分享歸納，教學假設。") +
          jMoneyQ("子女教育金（孩子 18 歲時要用）", "j_edu", eduI >= 0 ? S.goals[eduI].cost : J_EDU_DEFAULT, [500000, 1000000, 1500000, 2000000], true) +
          jQ("家裡還有其他人有收入嗎", jBtn("c5", 1, "有，雙薪", S.answers.c5 === 1) + jBtn("c5", 0, "沒有，只有我", S.answers.c5 === 0));
      } else if (ch === "done") {
        const eduI = jGoal("child", "edu");
        h += jQ("孩子現在幾歲", jNum("j_childNow", J.childNow == null ? "" : J.childNow, { min: 0, max: 30, label: "孩子現在幾歲" }) + '<span class="muted small">歲</span>',
          "孩子的日常花費已經包含在每月開銷裡，不另外計算。") +
          (J.childNow != null && J.childNow < 18 ? jMoneyQ("子女教育金（孩子 18 歲時要用）", "j_edu", eduI >= 0 ? S.goals[eduI].cost : J_EDU_DEFAULT, [500000, 1000000, 1500000, 2000000], true) : "") +
          jQ("家裡還有其他人有收入嗎", jBtn("c5", 1, "有，雙薪", S.answers.c5 === 1) + jBtn("c5", 0, "沒有，只有我", S.answers.c5 === 0));
      }
      return h;
    }
    if (k === 6) {
      const hs = J.house, H = S.housing;
      let h = '<h2>買房或租屋</h2>' + jQ("你打算？", jBtn("house", "buy", "買房", hs === "buy") + jBtn("house", "rent", "租屋", hs === "rent") + jBtn("house", "own", "已經有房", hs === "own"));
      if (hs === "buy") {
        const hMax = jHouseMaxAge();
        h += jQ("幾歲買", [2, 5, 8, 10].map((n) => age + n).filter((a) => a <= hMax).map((a) => jBtn("houseAge", a, a + " 歲", J.houseAge === a)).join("") +
          jNum("j_houseAge", J.houseAge, { min: age + 1, max: hMax, label: "幾歲買房" }) + '<span class="muted small">歲</span>',
          "官方沒有首購年齡統計，請自己選（最晚到預計退休的 " + hMax + " 歲）。" + (J.houseAge ? "" : '<strong class="j-need">還沒選年齡，選好才能前往下一站。</strong>')) +
          '<div class="j-q"><span class="j-ql">想住哪裡、多大？</span><div class="j-row">' +
          '<div><label>縣市</label><select data-jsel="county"><option value="">不指定（自己填總價）</option>' + COUNTY_DATA.map((c) => '<option value="' + c.name + '"' + (H.county === c.name ? " selected" : "") + '>' + c.name + '（每坪約 ' + c.unit + ' 萬）</option>').join("") + '</select></div>' +
          '<div><label>坪數（含公設）</label>' + jNum("ping", H.ping, { min: 1, max: 300, label: "坪數" }) + '</div>' +
          '<div><label>房屋總價（萬元）</label>' + jNum("price:w", H.price / 10000, { min: 0, step: 10, label: "房屋總價（萬元）" }) + '</div></div>' +
          '<p class="j-note">縣市每坪均價：實價雷達 2026 Q2（依實價登錄整理，非官方）。</p></div>' +
          jQ("頭期款比例", [10, 20, 30, 40].map((v) => jBtn("down", v, v + "%", H.downPct === v)).join("")) +
          jQ("房貸利率", RATE_PLANS.map((p) => jBtn("rate", p.rate, p.label, Math.abs(H.rate - p.rate) < 1e-9)).join(""),
            "新青安 1.775% 只適用前 3 年，第 4 年起逐年回升，另有年齡、所得、總價上限等條件。") +
          jQ("貸款年期", [20, 30, 40].map((v) => jBtn("hyears", v, v + " 年", H.years === v)).join(""));
      } else if (hs === "rent") h += '<p class="j-note">房租已包含在每月開銷的固定成本裡，不另外新增目標。</p>';
      else if (hs === "own") h += '<p class="j-note">你在整理行囊填了房貸 ' + fmt(S.l_mortgage) + '、不動產 ' + fmt(S.a_re) + '，每月貸款本息 ' + fmt(S.debtPay) + '。' +
        (S.l_mortgage === 0 && S.a_re === 0 ? "房貸和不動產都是 0，要不要回去補填？" : "對嗎？") + '</p>' + '<div class="j-opts">' + jBtn("goto", 1, "回整理行囊修改", false) + jBtn("goto", 2, "回每月開銷修改", false) + '</div>';
      return h;
    }
    if (k === 7) {
      const R = compute();
      return '<h2>市場風暴</h2><p class="muted">股價看板一片綠，你的投資帳戶一年內跌了 20%。這幾題決定你的風險承受意願，題目和「細節調整」步驟 3 的問卷相同。</p>' +
        jAnsQ("如果你的投資一年內跌了 20%，你會？", "w1", WILL_QS) +
        jAnsQ("一年內最多能接受虧損多少？", "w3", WILL_QS) +
        jAnsQ("你比較在意什麼？", "w4", WILL_QS) +
        jAnsQ("這筆投資最早什麼時候需要動用？", "c1", CAP_QS) +
        '<p class="j-note" id="jRiskNote">目前建議：' + esc(MODELS[R.rec].name) + '（能力、意願與可接受虧損三者取最保守）。</p>';
    }
    if (k === 9) {
      const late = age >= d.retire;
      const rAge = S.journey.retireAge || (late ? Math.min(70, age + 1) : d.retire);
      const gi = jGoal("retire", "retire"), cost = gi >= 0 ? S.goals[gi].cost : J_RETIRE_DEFAULT;
      const left = Math.max(0, Math.round(d.lifeExp - rAge));
      return '<h2>退休</h2>' + jQ("預計幾歲退休", jNum("j_retireAge", rAge, { min: age + 1, max: 70, label: "預計幾歲退休" }) + '<span class="muted small">歲</span>',
        "多數人約 " + d.retire + " 歲開始領勞保年金（勞保局近五年平均）；法定請領年齡 115 年起為 " + LIFE_STATS.pensionLegalAge + " 歲。依平均壽命，退休後大約還有 " + left + " 年（粗略估計，實際可能更久）。") +
        jMoneyQ("勞保、勞退以外，要自己準備多少", "j_retire", cost, [3000000, 5000000, 8000000, 10000000], true) +
        '<p class="j-note">勞保年金與勞退個人專戶不在本試算內，這裡只算你要另外準備的錢。</p>';
    }
    return jSettleHTML();
  }

  function jSettleHTML() {
    const R = compute(), m = MODELS[R.level];
    const goals = R.goals.map((g, i) => ({ g, f: R.funding.items[i] }));
    const prev = S.journey.prev;
    let h = '<h2>人生結算</h2><p class="muted">以下數字和「細節調整」步驟 4 相同。風險問卷的答案來自「市場風暴」與前面幾站，可到細節調整步驟 3 修改。</p>' +
      '<div class="j-sum">' +
      '<div><div class="small muted">每月自由現金流</div><div class="v">' + fmt(R.FCF) + '</div></div>' +
      '<div><div class="small muted">目標每月應存合計</div><div class="v">' + fmt(R.totalC) + '</div></div>' +
      '<div><div class="small muted">緊急預備金缺口</div><div class="v">' + fmt(R.efGap) + '</div></div>' +
      '<div><div class="small muted">建議配置</div><div class="v">' + esc(m.name) + '</div></div></div>';
    if (prev) { const P = (() => { const keep = S; S = clone(prev); const r = compute(); S = keep; return r; })();
      h += '<p class="j-note">上一局：目標 ' + prev.goals.length + ' 個、每月應存合計 ' + fmt(P.totalC) + '、自由現金流 ' + fmt(P.FCF) + '、建議 ' + esc(MODELS[P.level].name) + '。</p>'; }
    h += '<h3 class="small" style="margin:14px 0 0">目標達成情況（依優先順序分配每月可存的錢）</h3><ul class="j-goals">' +
      (goals.length ? goals.map(({ g, f }) => '<li><span>' + esc(g.name || "未命名") + '（' + (S.age + g.years) + ' 歲，約需 ' + fmtW(g.GT) + '）</span><span class="num">每月應存 ' + fmt(f.need) + '，分到 ' + fmt(f.give) +
        (f.rate == null ? "，已足" : "，達成率 " + pct(f.rate)) + '</span></li>').join("") : '<li>沒有目標</li>') + '</ul>' +
      '<h3 class="small" style="margin:14px 0 0">建議配置：' + esc(m.name) + '</h3><div class="j-alloc">' +
      ASSETS.map((a) => '<span style="width:' + m.w[a.key] + '%;background:var(' + a.color + ')" title="' + a.name + ' ' + m.w[a.key] + '%"></span>').join("") + '</div>' +
      '<div class="j-legend">' + ASSETS.map((a) => '<span><span class="swatch" style="background:var(' + a.color + ')"></span>' + a.name + ' ' + m.w[a.key] + '%</span>').join("") + '</div>' +
      '<h3 class="small" style="margin:16px 0 0">把這次的旅程紀錄寄給自己</h3><p class="j-note">內容包含各站的選擇、上面的數字與目標達成率。</p>' + mailFormHTML("j");
    return h;
  }

  /* ---- 道路、卡片、即時數字 ---- */
  function jRoadHTML() {
    const cur = jCur(), J = S.journey, ci = jIdx(cur);
    return J_CARDS.map((c, i) => {
      const state = { 4: J.marry, 5: J.child, 6: J.house }[c.k];
      const past = state === "done" || state === "own", skip = state === "no" || state === "rent";
      const ageTxt = c.k === 0 ? S.age + " 歲" : c.k === 4 && J.marry === "yes" && (J.marryAge || jAgeOf("marry", "wedding")) ? (J.marryAge || jAgeOf("marry", "wedding")) + " 歲"
        : c.k === 5 && J.child === "yes" && J.childAge ? J.childAge + " 歲" : c.k === 6 && J.house === "buy" && J.houseAge ? J.houseAge + " 歲"
        : c.k === 9 && J.retireAge ? J.retireAge + " 歲" : "";
      const flag = past ? (c.k === 4 ? "已婚" : c.k === 5 ? "孩子 " + (J.childNow == null ? "" : J.childNow + " 歲") : "有自住房") : skip ? (c.k === 6 ? "租屋" : "不要") : "";
      const cls = [i < ci ? "done" : "", i === ci ? "cur" : "", past ? "past" : "", skip ? "skip" : ""].filter(Boolean).join(" ");
      return '<li class="' + cls + '"' + (i === ci ? ' aria-current="step"' : "") + '>' +
        (i === ci ? '<span class="j-walker" id="jWalker"><img src="' + jImg("characters/" + jChar(), "01-back") + '" alt=""></span>' : "") +
        '<span class="j-st"><img src="' + jImg("icons", c.icon) + '" alt=""></span>' +
        '<button type="button" class="j-name" data-jact="goto" data-v="' + c.k + '"' + (i > ci && !J_REACHED.has(c.k) ? " disabled" : "") + '>' + c.t + '<span class="j-age">' + ageTxt + '</span>' + (flag ? '<span class="j-flag">' + flag + '</span>' : "") + '</button></li>';
    }).join("");
  }
  const J_REACHED = new Set();
  // 走路：背面兩張圖交替（§8.7；william 的第 2 張是第 1 張左右翻轉），停下時固定第 1 張；減少動態時不交替
  const J_WALK = ["01-back", "02-back-walk"];
  let jWalkTimer = null;
  function jWalk(w) {
    clearInterval(jWalkTimer); jWalkTimer = null;
    const img = w && w.querySelector("img"); if (!img) return;
    new Image().src = jImg("characters/" + jChar(), J_WALK[1]);              // 先載入第 2 張，交替時不閃白
    let n = 0;
    jWalkTimer = setInterval(() => {
      n++;
      img.src = jImg("characters/" + jChar(), J_WALK[n % 2]);
      if (n >= 4) { clearInterval(jWalkTimer); jWalkTimer = null; }            // 交替 4 次後停在第 1 張
    }, 110);
  }
  function renderJourney(focus, quiet = false) {
    const k = jCur(), i = jIdx(k), c = J_CARDS[i];
    for (let x = 0; x <= i; x++) J_REACHED.add(J_CARDS[x].k);
    $("jRoad").innerHTML = jRoadHTML();
    const last = k === 10, first = k === 0;
    $("jCard").innerHTML = '<div class="j-art"><img src="' + jImg("characters/" + jChar(), c.art) + '" alt=""></div><div>' +
      '<div class="small muted">第 ' + (i + 1) + ' 站／共 ' + J_CARDS.length + ' 站</div>' + jCardBody(k) +
      '<div class="j-nav">' + (first ? "" : '<button type="button" class="btn ghost" data-jact="prev">上一站</button>') +
      (last ? '<button type="button" class="btn" data-jact="replay">換個選擇再走一次</button>' + (S.journey.prev ? '<button type="button" class="btn ghost" data-jact="back">回到上一局</button>' : "") +
        '<button type="button" class="btn ghost" data-jact="detail">細節調整</button><button type="button" class="btn ghost" data-jact="mail">把結果寄給自己</button>'
        : (k <= 3 || k === 7 ? '<button type="button" class="btn ghost" data-jact="example">先用範例</button>' : "") + '<button type="button" class="btn" data-jact="next"' + (jBlocked(k) ? " disabled" : "") + '>' + (jIdx(k) === J_CARDS.length - 2 ? "看結算" : "下一站") + '</button>') +
      '</div></div>';
    const cur = $("jRoad").querySelector("li.cur"); if (!quiet && cur && cur.scrollIntoView) cur.scrollIntoView({ block: "nearest", inline: "center", behavior: "auto" });
    if (animOK()) { const w = $("jWalker"); if (w) { anime.animate(w, { translateY: [-8, 0], opacity: [0, 1], duration: 450, ease: "outQuad" }); jWalk(w); } }
    if (focus) { const h = $("jCard").querySelector("h2"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } }
    renderJourneyLive(compute());
  }
  function renderJourneyLive(R) {
    if (!$("jLive") || S.journey.step === "skipped") return;
    $("jLive").innerHTML = '<span>每月自由現金流 <strong>' + fmt(R.FCF) + '</strong></span><span>淨資產 <strong>' + fmt(R.NW) + '</strong></span><span>預備金缺口 <strong>' + fmt(R.efGap) + '</strong></span>' +
      (S.goals.length ? '<span>目標每月合計應存 <strong>' + fmt(R.totalC) + '</strong></span>' : "");
    const f = $("jFcfNote"); if (f) f.textContent = "收入 " + fmt(R.Y) + " − 支出 " + fmt(R.E) + " − 貸款本息 " + fmt(S.debtPay) + " ＝ 每月可存 " + fmt(R.FCF) + (R.FCF < 0 ? "，入不敷出，建議先檢查彈性支出。" : "。");
    const rn = $("jRiskNote"); if (rn) rn.textContent = "目前建議：" + MODELS[R.rec].name + "（能力、意願與可接受虧損三者取最保守）。";
    const e = $("jEfNote"); if (e) e.textContent = "預備金目標 " + fmt(R.EFt) + "，目前可動用 " + fmt(R.Lavail) + (R.efGap > 0 ? "，還差 " + fmt(R.efGap) + "。" : "，已經足夠。");
  }

  /* ---- 寫入 ---- */
  function jSetField(f, v) {
    if (f === "age") { const d = Math.round(v) - S.age; if (d) jShiftGoals(d); S.age = Math.round(v); return; }
    if (f === "price") { S.housing.price = v; S.housing.county = ""; jSyncHouse(); return; }
    if (f === "ping") { S.housing.ping = v; const p = countyPrice(); if (p != null) S.housing.price = p; jSyncHouse(); return; }
    if (f === "j_edu") { jSyncChild(v); return; }
    if (f === "j_retire") { jSyncRetire(null, v); return; }
    if (f === "j_marryAge") { S.journey.marryAge = Math.max(S.age + 1, Math.min(70, Math.round(v))); const gi = jGoal("marry", "wedding"); if (gi >= 0) S.goals[gi].years = S.journey.marryAge - S.age; return; }
    if (f === "j_childAge") { S.journey.childAge = Math.round(v); jSyncChild(); return; }
    if (f === "j_childNow") { S.journey.childNow = Math.max(0, Math.min(30, Math.round(v))); jSyncChild(); return; }
    if (f === "j_houseAge") { S.journey.houseAge = Math.max(S.age + 1, Math.min(jHouseMaxAge(), Math.round(v))); jSyncHouse(); return; }
    if (f === "j_retireAge") { jSyncRetire(Math.round(v)); return; }
    if (f in RANGES) S[f] = Math.min(RANGES[f][1], Math.max(RANGES[f][0], v));
  }
  // 表單改現在年齡時：遊戲目標的事件年齡不變、年數重算（§8.6 已決定 1）；沒有 src 的目標不動
  function jShiftGoals(delta) { S.goals.forEach((g) => { if (g.src) g.years = Math.max(0, g.years - delta); }); }
  // 買房年齡上限＝預計退休年齡（§8.2 卡片 6）；退休卡在後面，還沒選時用統計預設，已超過預設時放寬到 70
  function jHouseMaxAge() { const d = lifeDefaults(S.gender); return Math.max(S.age + 1, S.journey.retireAge || (S.age >= d.retire ? 70 : d.retire)); }
  // 這一站是否還有必填未完成（B6：選了買房就要自己選年齡）
  function jBlocked(k) { return k === 6 && S.journey.house === "buy" && !S.journey.houseAge; }
  // 表單改遊戲目標的年數時，事件年齡跟著改，道路旗子移動（§8.6 表第 2 列，B4）
  function jOnGoalYears(g) {
    if (!g || !g.src) return;
    const J = S.journey, at = S.age + g.years;
    const fit = (lo, hi) => { const a = Math.max(lo, Math.min(hi, at)); g.years = a - S.age; return a; };   // 超出範圍時目標年數跟著改回
    if (g.src === "marry" && J.marry === "yes") J.marryAge = fit(S.age + 1, 70);
    else if (g.src === "child" && J.child === "yes") {
      // 教育金在孩子 18 歲時用；推回的出生年齡要晚於現在才同步，並只更新另一個孩子目標，不覆蓋剛輸入的年數
      const born = g.kind === "edu" ? at - 18 : at;
      const other = g.kind === "edu" ? jGoal("child", "child") : jGoal("child", "edu");
      const otherYears = g.kind === "edu" ? born - S.age : born + 18 - S.age;
      if (born >= S.age + 1 && born <= 70 && otherYears <= GOAL_RANGES.years[1]) {
        J.childAge = born; S.child.years = born - S.age;
        if (other >= 0) S.goals[other].years = otherYears;
      }
    }
    else if (g.src === "child" && J.child === "done" && g.kind === "edu") J.childNow = Math.max(0, Math.min(30, 18 - g.years));
    else if (g.src === "house" && J.house === "buy") J.houseAge = fit(S.age + 1, jHouseMaxAge());
    else if (g.src === "retire") J.retireAge = fit(S.age + 1, 70);
    if ($("jCard")) renderJourney(false, true);
  }
  function jSyncChild(eduCost) {
    const J = S.journey, eduI = jGoal("child", "edu");
    const edu = eduCost != null ? eduCost : eduI >= 0 ? S.goals[eduI].cost : J_EDU_DEFAULT;
    if (J.child === "yes" && J.childAge) {
      jUpsert("child", "edu", "子女教育金", edu, J.childAge + 18 - S.age);
      S.child.years = Math.max(0, J.childAge - S.age);
      jUpsert("child", "child", CHILD_GOAL_NAME, childCost(S.child.tier).total, S.child.years);
    } else if (J.child === "done") {
      jRemove((g) => g.src === "child" && g.kind === "child");        // 已有孩子：日常花費已在每月開銷，不加學齡前目標（§8.4）
      if (J.childNow != null && J.childNow < 18) jUpsert("child", "edu", "子女教育金", edu, 18 - J.childNow);
      else jRemove((g) => g.src === "child" && g.kind === "edu");
    } else jRemove((g) => g.src === "child");
  }
  function jSyncHouse() {
    const J = S.journey;
    if (J.house === "buy" && J.houseAge) { jUpsert("house", "house", "購屋頭期款", S.housing.price * S.housing.downPct / 100, J.houseAge - S.age); syncHouseGoal(); }
    else jRemove((g) => g.kind === "house");
  }
  function jSyncRetire(rAge, cost) {
    if (rAge != null) S.journey.retireAge = Math.max(S.age + 1, Math.min(70, rAge));
    const d = lifeDefaults(S.gender);
    const age = S.journey.retireAge || (S.age >= d.retire ? Math.min(70, S.age + 1) : d.retire);
    S.journey.retireAge = age;
    const gi = jGoal("retire", "retire");
    jUpsert("retire", "retire", "退休準備（勞保勞退以外）", cost != null ? cost : gi >= 0 ? S.goals[gi].cost : J_RETIRE_DEFAULT, age - S.age);
  }
  // 進入卡片時補上預設值（玩家沒有動也能直接按下一站）
  function jEnter(k) {
    const d = lifeDefaults(S.gender), J = S.journey;
    if (k === 5 && J.child === "yes" && !J.childAge) { J.childAge = Math.max(d.child, J.marry === "yes" ? (J.marryAge || jAgeOf("marry", "wedding") || 0) : 0, S.age + 1); jSyncChild(); }
    if (k === 4 && J.marry === "yes" && !J.marryAge) J.marryAge = jAgeOf("marry", "wedding") || Math.max(S.age >= d.marry ? S.age + 1 : d.marry, S.age + 1);
    if (k === 9) jSyncRetire(J.retireAge);
  }
  function jGo(k, focus = true) {
    if (k > 0 && S.journey.step === 0) jBegin();
    S.journey.step = k; jEnter(k); jCommit(); renderJourney(focus);
  }
  function jStep(dir) { if (dir > 0 && jBlocked(jCur())) return; const i = jIdx(jCur()) + dir; if (i >= 0 && i < J_CARDS.length) jGo(J_CARDS[i].k); }

  function jExample(k) {
    const keys = { 0: ["age", "income", "otherIncome"], 1: ["a_cash", "a_stock", "a_bond", "a_gold", "a_reit", "a_re", "a_other", "l_mortgage", "l_student", "l_credit", "l_card", "l_other"],
      2: ["food", "fixed", "medical", "flexible", "debtPay"], 3: ["efMonths", "efBuffer", "efIncludeDebt"] }[k] || [];
    keys.forEach((f) => { if (f === "age") jSetField("age", DEFAULTS.age); else S[f] = DEFAULTS[f]; });
    if (k === 0) S.answers.c2 = DEFAULTS.answers.c2;
    if (k === 1) S.answers.w2 = DEFAULTS.answers.w2;
    if (k === 7) { ["w1", "w3", "w4", "c1"].forEach((q) => { S.answers[q] = DEFAULTS.answers[q]; }); S.pick = null; }
  }

  function jAct(act, v) {
    const J = S.journey;
    if (act === "next") return jStep(1);
    if (act === "prev") return jStep(-1);
    if (act === "goto") { if (jIdx(+v) > jIdx(jCur()) && jBlocked(jCur())) return; return jGo(+v); }
    if (act === "example") { jExample(jCur()); jCommit(); return renderJourney(); }
    if (act === "detail") { $("tool").scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); return; }
    if (act === "mail") { $("mailBtn").click(); return; }
    if (act === "replay") {   // 換個選擇再走一次：從卡片 4 開始，卡片 0–3 保留；上一局存一份（§8.6）
      const p = clone(S); p.journey.prev = null; J.prev = p;
      if (J.marry !== "done") { J.marry = null; J.marryAge = null; } if (J.child !== "done") { J.child = null; J.childAge = null; } if (J.house !== "own") { J.house = null; J.houseAge = null; }
      return jGo(4);
    }
    if (act === "back") { if (!J.prev) return; S = clone(J.prev); S.journey.prev = null; S.journey.step = 10; fillInputs(); jCommit(); return renderJourney(); }
    if (act === "set") { const [f, val] = v.split("="); jSetField(f, +val); }
    else if (act === "ans") { const [q, val] = v.split("="); S.answers[q] = +val; S.pick = null; }
    else if (act === "gender") S.gender = v;
    else if (act === "efDebt") S.efIncludeDebt = v === "1";
    else if (act === "marry") { J.marry = v; if (v !== "yes") { J.marryAge = null; jRemove((g) => g.src === "marry"); } else jEnter(4); }
    else if (act === "houseAge") jSetField("j_houseAge", +v);
    else if (act === "child") { J.child = v; if (v !== "done") J.childNow = null; if (v === "no") S.answers.c5 = 4; jEnter(5); jSyncChild(); }
    else if (act === "tier") { S.child.tier = +v; jSyncChild(); }
    else if (act === "c5") S.answers.c5 = +v;
    else if (act === "house") { J.house = v; jEnter(6); jSyncHouse(); }
    else if (act === "down") { S.housing.downPct = +v; jSyncHouse(); }
    else if (act === "rate") S.housing.rate = +v;
    else if (act === "hyears") S.housing.years = +v;
    jCommit(); renderJourney();
  }

  /* ---- 3D 人生旅程橋接（D-2026-12-13-05）：web/js/journey-3d.js 透過 window.AAL_GAME 讀寫正式資料 ---- */
  // 結婚、孩子、買房、退休沿用上面的 jSync*／jEnter 建立目標；旅程沒問的細節（婚禮花費、縣市坪數、育兒程度等）用範例值，可在進階調整修改。
  const LIFE_KEYS = ["marry", "child", "house", "retireAge"];
  function gameGet() {
    const R = compute(), d = lifeDefaults(S.gender), J = S.journey, m = MODELS[R.level];
    return Object.assign(gameValues(S), {
      gender: S.gender, age: S.age, answered: J.answered.slice(),
      ages: { marry: J.marryAge, child: J.childAge, house: J.houseAge, retire: J.retireAge },   // 已寫入的事件年齡（沒有時為 null）
      life: { marry: d.marry, child: d.child, retire: d.retire, lifeExp: d.lifeExp },
      defaults: gameDefaults(S.gender),
      calc: { fcf: R.FCF, efNeed: R.EFt, efGap: R.efGap, level: R.level, model: { name: m.name, w: Object.assign({}, m.w) } }
    });
  }
  function gameSet(key, v) {
    if (!GAME_KEYS.includes(key)) return gameGet();
    const J = S.journey;
    if (LIFE_KEYS.includes(key)) jBegin();   // 第一次回答人生事件時，移除範例裡同類型的目標，避免重複
    if (key === "marry" && ["yes", "no", "done"].includes(v)) {
      J.marry = v;
      if (v === "yes") jEnter(4); else { J.marryAge = null; jRemove((g) => g.src === "marry"); }
    } else if (key === "child" && ["yes", "no", "done"].includes(v)) {
      J.child = v; if (v !== "done") J.childNow = null; if (v === "no") S.answers.c5 = 4;
      jEnter(5); jSyncChild();
    } else if (key === "house" && ["buy", "rent", "own"].includes(v)) {
      J.house = v;
      if (v === "buy") J.houseAge = J.houseAge || Math.min(S.age + 5, jHouseMaxAge());   // 旅程不問幾歲買：預設 5 年後，可在進階調整改
      else J.houseAge = null;
      jSyncHouse();
    } else if (key === "retireAge" && typeof v === "number" && isFinite(v)) jSyncRetire(Math.round(v));
    else if (!gameApplyBasic(S, key, v)) return gameGet();
    gameMark(S, key);
    jCommit();   // 重畫目標與表單、重算並存檔
    return gameGet();
  }
  function gameSetProfile(p) {
    if (p && GENDERS.includes(p.gender)) S.gender = p.gender;
    if (p && typeof p.age === "number" && isFinite(p.age)) jSetField("age", Math.min(RANGES.age[1], Math.max(RANGES.age[0], Math.round(p.age))));
    jCommit(); return gameGet();
  }
  // 重玩：清掉答過的紀錄，主問題欄位回到範例值，移除遊戲建立的目標（表單裡自己加的目標不動）
  function gameReset() {
    const J = S.journey;
    ["income", "a_cash", "food", "fixed", "medical", "flexible", "efMonths"].forEach((k) => { S[k] = DEFAULTS[k]; });
    S.answers.w1 = DEFAULTS.answers.w1; S.pick = null;
    Object.assign(J, { marry: null, marryAge: null, child: null, childAge: null, childNow: null, house: null, houseAge: null, retireAge: null, answered: [] });
    jRemove((g) => g.src);
    jCommit(); return gameGet();
  }
  // 一定要走完旅程（D-2026-12-13-06）：每次開啟頁面，進階調整（#tool）都先隱藏；
  // 只有在結算站按「查看詳細結果」才顯示（不看存檔，重新整理後要再從旅程結算站進來）
  const resizeCharts = () => { if (typeof Chart !== "undefined") Object.values(Chart.instances || {}).forEach((c) => c.resize()); };
  function showResults(to) {   // to：要捲到的元素（預設＝儀表板頂端）
    const t = $("tool"); if (!t) return;
    const dest = to || t;
    const was = t.hidden; t.hidden = false;
    // 圖表在隱藏時建立的尺寸是 0，顯示後要重新量一次
    // 版面在捲動、字型載入後還會再動一兩次，所以隔一段時間再量一次（總覽圓環曾因尺寸停在隱藏時的值而縮在左上角）
    if (was) { requestAnimationFrame(resizeCharts); setTimeout(resizeCharts, 300); if (document.fonts && document.fonts.ready) document.fonts.ready.then(resizeCharts); }
    // 手機：關掉全螢幕層後版面與網址列高度要過一兩個畫格才穩定，只捲一次會被吃掉而停在開場畫面，所以分次補捲
    const go = () => { const y = dest.getBoundingClientRect().top + window.scrollY - (parseFloat(getComputedStyle(dest).scrollMarginTop) || 0); window.scrollTo(0, Math.max(0, y)); };
    go(); requestAnimationFrame(() => { go(); requestAnimationFrame(go); }); setTimeout(go, 120); setTimeout(go, 400);
    if (was && !reduce) setTimeout(rollIn, 250);   // 數字從 0 滾到實際值（2026-12-18）
  }
  // 直接填表（2026-12-21 改寫 D-2026-12-13-06）：首屏、最後一幕、3D 開始畫面都可以不玩旅程，用範例數字直接進儀表板並展開分頁 1
  function quickForm() {
    if (window.AAL_JOURNEY) window.AAL_JOURNEY.close(true);
    $("quickNote").hidden = false;
    openEditor(1);
    showResults(isPhone() ? null : $("editor"));   // 手機的編輯面板是全螢幕疊層，捲到儀表板頂端即可
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-quick-form]"); if (!b) return;
    e.preventDefault(); quickForm();
  });
  window.AAL_GAME = Object.freeze({ get: gameGet, set: gameSet, setProfile: gameSetProfile, reset: gameReset, showResults: () => { $("quickNote").hidden = true; showResults(); }, mailForm: (ctx) => mailFormHTML(ctx) });

  function initJourney() {
    // D-2026-12-13-05：舊卡片式旅程改由 3D 旅程（全螢幕）取代，M3 再移除舊程式；這裡先隱藏舊介面
    const box0 = $("journey"); if (box0) { box0.hidden = true; $("jOpen").hidden = false; $("introSkip").setAttribute("href", "#sc5"); return; }
    const box = $("journey"); if (!box) return;
    box.addEventListener("click", (e) => {
      const b = e.target.closest("[data-jact]"); if (!b || b.disabled) return;
      e.stopPropagation(); jAct(b.dataset.jact, b.dataset.v);
    });
    box.addEventListener("input", (e) => {
      const t = e.target;
      if (t.dataset.jrange === "weddingCost") { const v = +t.value; $("jWedOut").textContent = fmtW(v); jUpsert("marry", "wedding", "結婚基金", v, (S.journey.marryAge || S.age + 1) - S.age); jCommit(); renderJourneyLive(compute()); $("jRoad").innerHTML = jRoadHTML(); return; }
      if (t.dataset.jsel === "county") { S.housing.county = countyOf(t.value) ? t.value : ""; const p = countyPrice(); if (p != null) S.housing.price = p; jSyncHouse(); jCommit(); return renderJourney(); }
      if (!t.dataset.jnum) return;
      const [f, unit] = t.dataset.jnum.split(":");
      const raw = parseFloat(t.value); if (t.value.trim() === "" || !isFinite(raw) || raw < 0) return;
      jSetField(f, unit === "w" ? raw * 10000 : raw);
      if (f === "j_houseAge") { const nb = $("jCard").querySelector('[data-jact="next"]'); if (nb) nb.disabled = jBlocked(jCur()); const nd = $("jCard").querySelector(".j-need"); if (nd && !jBlocked(jCur())) nd.remove(); }
      jCommit(); renderJourneyLive(compute());
      $("jRoad").innerHTML = jRoadHTML();
      t.closest(".j-q") && t.closest(".j-q").querySelectorAll("[data-jact=set]").forEach((b) => b.setAttribute("aria-pressed", "false"));
    }, true);
    box.addEventListener("change", (e) => { if (e.target.dataset.jnum || e.target.dataset.jrange) renderJourney(); });
    const show = (on) => { box.hidden = !on; $("jOpen").hidden = on; $("introSkip").setAttribute("href", on ? "#journey" : "#tool"); };
    $("jSkip").addEventListener("click", () => { S.journey.step = "skipped"; save(); show(false); $("tool").scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); });
    $("jOpen").addEventListener("click", () => { S.journey.step = 0; save(); show(true); renderJourney(true); box.scrollIntoView({ behavior: reduce ? "auto" : "smooth" }); });
    if (S.journey.step === "skipped") { show(false); return; }
    show(true); renderJourney(false);
  }
  // 表單刪掉遊戲目標時，對應狀態改成「不要」（§8.6）
  function jOnGoalDeleted(g) {
    if (!g || !g.src) return;
    const J = S.journey;
    if (g.src === "marry") { J.marry = "no"; J.marryAge = null; }
    if (g.src === "child" && !S.goals.some((x) => x.src === "child")) J.child = "no";
    if (g.src === "house") { J.house = "rent"; J.houseAge = null; }   // 買房卡沒有「不要」，刪購屋目標視為租屋
    // 退休目標刪掉就是刪掉；再走到退休卡（含重玩）時依 retireAge 重建（B7）
    if ($("jCard")) renderJourney(false, true);
  }

  /* ---------- 玻璃質感（2026-12-18）：卡片游標聚光（只在有滑鼠的裝置） ---------- */
  function initGlass() {
    const tool = $("tool"); if (!tool) return;
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      let raf = 0, last = null;
      tool.addEventListener("pointermove", (e) => {
        const card = e.target.closest && e.target.closest(".kpi, .dcard"); if (!card) return;
        last = [card, e.clientX, e.clientY];
        if (raf) return;
        raf = requestAnimationFrame(() => { raf = 0; const [c, x, y] = last, r = c.getBoundingClientRect();
          c.style.setProperty("--mx", (x - r.left) + "px"); c.style.setProperty("--my", (y - r.top) + "px"); });
      }, { passive: true });
    }
    // 頂部列原本計畫用 liquidGL 做真折射；實測（2026-12-18）它會把目標設成 pointer-events:none（分頁按不到），
    // 且折射的是靜態快照、捲動後內容錯位，故不採用，頂部列維持 CSS backdrop-filter 玻璃
  }

  function start() {
    try { initIntro(); } catch (e) {}   // 展示首頁出錯不影響工具本身
    if (typeof Chart === "undefined") {
      document.querySelector(".summary").insertAdjacentHTML("afterend", '<div class="callout warn">圖表函式庫載入失敗，請確認網路連線後重新整理。</div>');
      return;
    }
    initCharts();
    try { initDash(); } catch (e) {}   // 儀表板出錯不影響原本的步驟功能
    try { initGlass(); } catch (e) {}  // 玻璃質感只是加分，出錯不影響功能
    try { fillInputs(); update(); initJourney(); }
    catch (e) {
      // 存檔造成畫面錯誤時：清掉存檔、改用範例數字，並告訴使用者（審查 H-1）
      // 不直接刪除使用者資料：先備份到另一個 key，再改用範例數字
      try { const bad = localStorage.getItem(STORE_KEY); if (bad != null) localStorage.setItem(STORE_KEY + "-bad", bad); } catch (e2) {}
      try {
        S = clone(DEFAULTS); fillInputs(); update();
        document.querySelector(".summary").insertAdjacentHTML("afterend", '<div class="callout warn">先前儲存的資料無法顯示，已改用範例數字（原資料已備份在瀏覽器中）。</div>');
      } catch (e3) {
        document.querySelector(".summary").insertAdjacentHTML("afterend", '<div class="callout warn">頁面發生錯誤，請重新整理。</div>');
      }
    }
    const m = /^#step([1-4])$/.exec(location.hash); go(m ? +m[1] : 1, true);
    window.addEventListener("hashchange", () => { const h = /^#step([1-4])$/.exec(location.hash); if (h) go(+h[1], true); });
  }
  start();
})();
