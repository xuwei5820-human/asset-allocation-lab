// 唯讀載入 web/js/app.js 裡的計算程式碼（不修改原檔；2026-12-12 前程式內嵌在 web/index.html，舊 fixture 仍是 HTML，同樣可讀）。
// 取「參數」到「圖表」之間的程式片段，在 Node 的 vm 沙盒中執行，
// 並把 compute()、各計算節點、工具函式與常數交出來給測試使用。
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const START = "/* ---------- 參數 ---------- */";
const END = "/* ---------- 圖表 ---------- */";
const OPTIONAL = ["monthlyRate", "n1CashFlow", "n2Balance", "n3Goals", "n4EmergencyFund", "n5Capacity",
  "n6Willingness", "n7Level", "n8Investable", "n9Allocation", "n10aShock", "n10bProjection",
  "n10cGoalFunding", "n10dHousing", "HOUSING_DEFAULTS", "PROJ_DEFAULTS", "normalize", "RANGES",
  "COUNTY_DATA", "countyOf", "RATE_PLANS", "CHILD_TIERS", "childCost",
  "GOAL_KINDS", "kindFromName", "goalIndexOf", "LIFE_STATS", "lifeDefaults", "normalizeJourney", "JOURNEY_DEFAULTS",
  "GAME_KEYS", "splitEssential", "gameValues", "gameDefaults", "gameApplyBasic", "gameMark"];

/** @param {string} rel 相對於 tests/ 的程式檔（.js 或含內嵌程式的舊 .html）路徑 */
export function loadApp(rel = "../web/js/app.js") {
  const html = readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");
  const i = html.indexOf(START), j = html.indexOf(END);
  if (i < 0 || j < 0 || j < i) throw new Error(rel + " 結構改變，找不到計算區段標記");
  const body = html.slice(i, j);
  const opt = OPTIONAL.map((n) => `${n}: typeof ${n} === "undefined" ? undefined : ${n}`).join(",\n  ");
  const code = `(function () { "use strict";
${body}
return {
  compute, setState: (s) => { S = s; }, getState: () => S,
  num, esc, fmt, fmtW, pct, levelOf, clone,
  ASSETS, MODELS, DEFAULTS, ACCEPT_LOSS, CAP_QS, WILL_QS,
  ${opt}
}; })()`;
  // 沙盒沒有 localStorage／document：原程式讀 localStorage 包在 try 裡，會改用 DEFAULTS
  return vm.runInNewContext(code, { Math, JSON, Object, String, Number, parseFloat, isFinite });
}

const app = loadApp();
export default app;

/** 以任意狀態 s 執行原程式的 compute() */
export function computeWith(s) {
  app.setState(s);
  return app.compute();
}
