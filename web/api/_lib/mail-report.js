// 寄送試算結果：驗證前端送來的資料，並在伺服器端組出信件（2026-12-13 決策：Vercel function＋Gmail SMTP、不留存）。
// 信件內容一律由這裡依固定格式產生，前端只送數字、選項代碼與長度受限的目標名稱，避免 API 被拿去寄任意內容。
// 檔名以底線開頭的資料夾不會被 Vercel 當成 API 路徑。

// 與 web/js/app.js 的 MODELS、ASSETS 相同（tests/send-result.test.js 會比對兩邊是否一致）
export const MODELS = [
  { name: "保守型", w: { stock: 20, bond: 50, gold: 10, reit: 5, cash: 15 } },
  { name: "穩健偏保守", w: { stock: 35, bond: 40, gold: 10, reit: 5, cash: 10 } },
  { name: "穩健型", w: { stock: 50, bond: 30, gold: 8, reit: 7, cash: 5 } },
  { name: "成長型", w: { stock: 65, bond: 20, gold: 7, reit: 5, cash: 3 } },
  { name: "積極型", w: { stock: 80, bond: 10, gold: 5, reit: 3, cash: 2 } }
];
export const ASSETS = [
  { key: "stock", name: "股票" }, { key: "bond", name: "債券" }, { key: "gold", name: "黃金" },
  { key: "reit", name: "REITs" }, { key: "cash", name: "現金" }
];

export const MAX_GOALS = 12;
export const MAX_NAME = 30;
const MONEY_MAX = 1e11;

const isObj = (v) => v != null && typeof v === "object" && !Array.isArray(v);
const fail = (code) => { const e = new Error(code); e.code = code; throw e; };

/** 信箱：單一地址、無空白與換行、長度 ≤ 254 */
export function validEmail(v) {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (s.length < 6 || s.length > 254) return null;
  if (!/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(s)) return null;
  if (/\.\.|^\.|\.@/.test(s)) return null;
  return s;
}

const money = (v, nullable = false) => {
  if (v == null && nullable) return null;
  if (typeof v !== "number" || !isFinite(v)) fail("bad_report");
  return Math.round(Math.max(-MONEY_MAX, Math.min(MONEY_MAX, v)));
};
const ratio = (v) => {
  if (v == null) return null;
  if (typeof v !== "number" || !isFinite(v)) fail("bad_report");
  return Math.max(-100, Math.min(100, v));
};
const int = (v, lo, hi, nullable = true) => {
  if (v == null) { if (nullable) return null; fail("bad_report"); }
  if (typeof v !== "number" || !isFinite(v)) fail("bad_report");
  const n = Math.round(v);
  if (n < lo || n > hi) fail("bad_report");
  return n;
};
const pick = (v, list) => (list.includes(v) ? v : null);

/** 目標名稱：去掉控制字元、角括號與網址樣式的字串，限長 MAX_NAME */
export function cleanName(v) {
  if (typeof v !== "string") return "未命名";
  let s = v.replace(/[\u0000-\u001f\u007f<>]/g, " ")
    .replace(/(https?:\/\/|www\.)\S*/gi, "")
    .replace(/[a-z0-9-]*[a-z][a-z0-9-]*\.[a-z]{2,}\S*/gi, "")
    .replace(/\s+/g, " ").trim();
  if (s.length > MAX_NAME) s = s.slice(0, MAX_NAME);
  return s || "未命名";
}

/** 驗證整份報告，回傳只含允許欄位的新物件；不合格丟出 code＝bad_report */
export function validateReport(r) {
  if (!isObj(r)) fail("bad_report");
  if (!Array.isArray(r.goals) || r.goals.length > MAX_GOALS) fail("bad_report");
  const out = {
    age: int(r.age, 18, 100, false),
    fcf: money(r.fcf), sr: ratio(r.sr),
    nw: money(r.nw), assetsTotal: money(r.assetsTotal), liabTotal: money(r.liabTotal),
    efMonths: int(r.efMonths, 0, 36, false), efGap: money(r.efGap),
    goals: r.goals.map((g) => {
      if (!isObj(g)) fail("bad_report");
      return { name: cleanName(g.name), age: int(g.age, 0, 150, false), gt: money(g.gt), need: money(g.need), give: money(g.give), rate: ratio(g.rate) };
    }),
    totalC: money(r.totalC),
    rec: int(r.rec, 0, MODELS.length - 1, false), level: int(r.level, 0, MODELS.length - 1, false),
    investable: money(r.investable),
    journey: null, prev: null
  };
  if (r.journey != null) {
    const j = r.journey;
    if (!isObj(j)) fail("bad_report");
    out.journey = {
      marry: pick(j.marry, ["yes", "no", "done"]), marryAge: int(j.marryAge, 18, 100),
      child: pick(j.child, ["yes", "no", "done"]), childAge: int(j.childAge, 18, 100), childNow: int(j.childNow, 0, 30),
      house: pick(j.house, ["buy", "rent", "own"]), houseAge: int(j.houseAge, 18, 100),
      county: typeof j.county === "string" && /^[一-鿿]{2,4}$/.test(j.county) ? j.county : null,
      retireAge: int(j.retireAge, 19, 100)
    };
  }
  if (r.prev != null) {
    const p = r.prev;
    if (!isObj(p)) fail("bad_report");
    out.prev = { goals: int(p.goals, 0, 99, false), totalC: money(p.totalC), fcf: money(p.fcf), level: int(p.level, 0, MODELS.length - 1, false) };
  }
  return out;
}

// 格式與 web/js/app.js 的 fmt、fmtW、pct 相同
export const fmt = (v) => (v == null || !isFinite(v)) ? "—" : "NT$" + Math.round(v).toLocaleString("zh-TW");
export const fmtW = (v) => { if (v == null || !isFinite(v)) return "—"; const a = Math.abs(v); const s = v < 0 ? "−" : ""; return a >= 10000 ? s + (a / 10000).toLocaleString("zh-TW", { maximumFractionDigits: 1 }) + " 萬" : s + Math.round(a).toLocaleString("zh-TW"); };
export const pct = (v, d = 0) => (v == null || !isFinite(v)) ? "—" : (v * 100).toFixed(d) + "%";

function journeyLines(j) {
  const L = [];
  if (j.marry === "yes") L.push("結婚：打算 " + (j.marryAge != null ? j.marryAge + " 歲" : "之後") + "結婚");
  else if (j.marry === "no") L.push("結婚：目前不打算");
  else if (j.marry === "done") L.push("結婚：已經結婚");
  if (j.child === "yes") L.push("孩子：打算 " + (j.childAge != null ? j.childAge + " 歲" : "之後") + "迎接第一個孩子");
  else if (j.child === "no") L.push("孩子：目前不打算");
  else if (j.child === "done") L.push("孩子：已經有孩子" + (j.childNow != null ? "（現在 " + j.childNow + " 歲）" : ""));
  if (j.house === "buy") L.push("住房：打算 " + (j.houseAge != null ? j.houseAge + " 歲" : "之後") + (j.county ? "在" + j.county : "") + "買房");
  else if (j.house === "rent") L.push("住房：租屋");
  else if (j.house === "own") L.push("住房：已經有房");
  if (j.retireAge != null) L.push("退休：預計 " + j.retireAge + " 歲退休");
  return L;
}

/** 依驗證過的報告組出信件（主旨、純文字、HTML）。day＝YYYY-MM-DD */
export function buildMail(r, day) {
  const M = MODELS[r.level], L = [], title = r.journey ? "人生旅程試算紀錄" : "試算紀錄";
  L.push("資產配置實驗室｜" + title + "（" + day + "）", "");
  if (r.journey) {
    const jl = journeyLines(r.journey);
    L.push("【人生旅程的選擇】", "現在年齡：" + r.age + " 歲");
    jl.forEach((s) => L.push("・" + s));
    L.push("");
  }
  L.push("【每月現金流】", "每月自由現金流：" + fmt(r.fcf), "現金儲蓄率：" + (r.sr == null ? "—" : pct(r.sr, 1)), "");
  L.push("【資產負債】", "淨資產：" + fmt(r.nw) + "（資產 " + fmtW(r.assetsTotal) + "／負債 " + fmtW(r.liabTotal) + "）",
    "緊急預備金（目標 " + r.efMonths + " 個月）：" + (r.efGap > 0 ? "還差 " + fmt(r.efGap) : "已足額"), "");
  L.push("【人生目標與達成情況】（依優先順序分配每月可存的錢）");
  if (r.goals.length) {
    r.goals.forEach((g) => L.push("・" + g.name + "（" + g.age + " 歲，約需 " + fmtW(g.gt) + "）：每月應存 " + fmt(g.need) + "，分到 " + fmt(g.give) +
      (g.rate == null ? "，已足" : "，達成率 " + pct(g.rate))));
    L.push("所有目標每月合計應存：" + fmt(r.totalC));
  } else L.push("（尚未設定目標）");
  L.push("", "【風險與配置】", "風險屬性（建議）：" + MODELS[r.rec].name + (r.level !== r.rec ? "；目前查看：" + M.name : ""),
    M.name + "配置比例：" + ASSETS.map((a) => a.name + " " + M.w[a.key] + "%").join("、"),
    "可配置金額：" + fmt(r.investable), "");
  if (r.prev) {
    L.push("【上一局比較】", "上一局：目標 " + r.prev.goals + " 個、每月應存合計 " + fmt(r.prev.totalC) + "、自由現金流 " + fmt(r.prev.fcf) + "、建議 " + MODELS[r.prev.level].name, "");
  }
  L.push("※ 報酬率、通膨、範例組合與衝擊幅度都是教學假設，不是預測，也不是投資建議；本工具不推薦個別金融商品。",
    "※ 這封信由資產配置實驗室依你的要求寄出；網站不會保存你的信箱與試算內容。如果不是你本人申請，可以忽略這封信。");
  const text = L.join("\n");
  const escH = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const html = '<div style="font-family:system-ui,-apple-system,\'Noto Sans TC\',sans-serif;font-size:15px;line-height:1.7;color:#17242A">' +
    L.map((s) => s === "" ? "<br>" : /^【/.test(s) ? "<p style=\"margin:10px 0 2px;font-weight:700\">" + escH(s) + "</p>" : "<div>" + escH(s) + "</div>").join("") + "</div>";
  return { subject: "資產配置實驗室｜" + title + " " + day, text, html };
}

/** 台灣日期 YYYY-MM-DD */
export function taipeiDay(d = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
