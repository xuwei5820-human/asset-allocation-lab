// fast-check 產生器：依 web/index.html 輸入欄位的 min／max 產生任意狀態 S
import fc from "fast-check";
import app from "./load-app.js";

export const money = (max = 10_000_000) => fc.integer({ min: 0, max });
const level = fc.integer({ min: 0, max: 4 });

export const goalArb = fc.record({
  name: fc.string({ maxLength: 20 }),
  cost: money(50_000_000),
  years: fc.integer({ min: 0, max: 50 }),   // 欄位 min=0 max=50
  assigned: money(10_000_000),
  kind: fc.constantFrom("custom", "house", "child", "edu", "wedding", "retire", "car", "study")
});

export const stateArb = fc.record({
  income: money(500_000), otherIncome: money(200_000),
  food: money(100_000), fixed: money(200_000), medical: money(50_000),
  flexible: money(200_000), debtPay: money(300_000),
  annualReturn: fc.double({ min: 0, max: 15, noNaN: true }),   // 欄位 0–15
  goalGrowth: fc.double({ min: 0, max: 10, noNaN: true }),     // 欄位 0–10
  goals: fc.array(goalArb, { maxLength: 6 }),
  a_cash: money(), a_stock: money(), a_bond: money(), a_gold: money(),
  a_reit: money(), a_re: money(50_000_000), a_other: money(),
  l_mortgage: money(30_000_000), l_student: money(2_000_000), l_credit: money(5_000_000),
  l_card: money(1_000_000), l_other: money(),
  efMonths: fc.integer({ min: 3, max: 12 }),                   // 滑桿 3–12
  efBuffer: money(1_000_000),
  efIncludeDebt: fc.boolean(),
  answers: fc.record({ c1: level, c2: level, c5: level, w1: level, w2: level, w3: level, w4: level }),
  pick: fc.option(level, { nil: null }),
  shocks: fc.record({
    stock: fc.integer({ min: -60, max: 40 }), bond: fc.integer({ min: -60, max: 40 }),
    gold: fc.integer({ min: -60, max: 40 }), reit: fc.integer({ min: -60, max: 40 }),
    cash: fc.integer({ min: -60, max: 40 })
  }),
  age: fc.integer({ min: 18, max: 70 }),                       // 欄位 18–70
  inflation: fc.double({ min: 0, max: 6, noNaN: true }),       // 滑桿 0–6
  projContribution: fc.option(money(200_000), { nil: null }),  // null＝跟隨自由現金流
  housing: fc.record({
    price: money(50_000_000),
    downPct: fc.integer({ min: 0, max: 100 }),
    rate: fc.double({ min: 0, max: 10, noNaN: true }),
    years: fc.integer({ min: 1, max: 40 }),
    county: fc.constantFrom("", "臺北市", "新北市", "臺中市", "高雄市", "澎湖縣"),   // 空字串＝不指定縣市
    ping: fc.double({ min: 1, max: 300, noNaN: true })
  }),
  child: fc.record({ tier: fc.integer({ min: 0, max: 2 }), years: fc.integer({ min: 0, max: 20 }) })
}).map((s) => Object.assign(app.clone(app.DEFAULTS), s));

/** 相對誤差比較（金額量級大，用相對＋絕對容差） */
export const close = (a, b, rel = 1e-9, abs = 1e-6) =>
  Math.abs(a - b) <= Math.max(abs, rel * Math.max(Math.abs(a), Math.abs(b)));
