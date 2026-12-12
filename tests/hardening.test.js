// 審查 Phase A（A2／A3）：存檔與輸入驗證。任意狀態都不能讓計算出現 NaN、拋錯或默默變成積極型
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import fc from "fast-check";
import app from "./load-app.js";
import { stateArb } from "./arbitraries.js";

fc.configureGlobal({ numRuns: 500 });
// vm 沙盒內建立的物件原型不同，用 JSON 比較內容
const J = (o) => JSON.stringify(o);
const fin = (v) => typeof v === "number" && Number.isFinite(v);
const KEYS = ["Y", "FCF", "NW", "financial", "totalC", "assigned", "EFt", "efGap", "Lavail", "efRatio", "cap", "will", "investable"];

// 任意 JSON 值：模擬舊版、損壞或被竄改的 localStorage 內容
const junk = fc.oneof(fc.constant(null), fc.boolean(), fc.double(), fc.string(), fc.integer({ min: -1e9, max: 1e9 }),
  fc.constant(NaN), fc.constant(Infinity), fc.constant(-Infinity), fc.array(fc.integer(), { maxLength: 3 }), fc.object({ maxDepth: 1 }));
const junkGoal = fc.oneof(junk, fc.record({ name: junk, cost: junk, years: junk, assigned: junk }, { requiredKeys: [] }));
const junkState = fc.record({
  income: junk, food: junk, debtPay: junk, annualReturn: junk, goalGrowth: junk, a_cash: junk, a_stock: junk,
  efMonths: junk, efBuffer: junk, efIncludeDebt: junk, pick: junk, age: junk, inflation: junk, projContribution: junk,
  goals: fc.oneof(junk, fc.array(junkGoal, { maxLength: 4 })),
  answers: fc.oneof(junk, fc.record({ c1: junk, c2: junk, c5: junk, w1: junk, w2: junk, w3: junk, w4: junk }, { requiredKeys: [] })),
  shocks: fc.oneof(junk, fc.record({ stock: junk, bond: junk, gold: junk, reit: junk, cash: junk }, { requiredKeys: [] })),
  housing: fc.oneof(junk, fc.record({ price: junk, downPct: junk, rate: junk, years: junk, county: junk, ping: junk }, { requiredKeys: [] })),
  child: fc.oneof(junk, fc.record({ tier: junk, years: junk }, { requiredKeys: [] })),
  gender: junk,
  journey: fc.oneof(junk, fc.record({ marry: junk, child: junk, childAge: junk, childNow: junk, house: junk, houseAge: junk, retireAge: junk,
    seed: junk, eventCount: junk, events: fc.oneof(junk, fc.array(fc.oneof(junk, fc.record({ id: fc.constantFrom("E1", "E6", "E9"), age: junk, choice: junk, ok: junk, applied: junk })), { maxLength: 5 })),
    prev: fc.oneof(junk, fc.record({ income: junk, journey: junk }, { requiredKeys: [] })), step: fc.oneof(junk, fc.constant("skipped")) }, { requiredKeys: [] }))
}, { requiredKeys: [] });

describe("A2 存檔驗證 normalize()", () => {
  test("合法狀態原樣保留（不改變任何既有計算）", () => {
    fc.assert(fc.property(stateArb, (s) => { assert.equal(J(app.normalize(s)), J(s)); }));
  });
  test("冪等：normalize(normalize(x)) = normalize(x)", () => {
    fc.assert(fc.property(fc.oneof(junkState, junk), (x) => {
      const a = app.normalize(x); assert.equal(J(app.normalize(a)), J(a));
    }));
  });
  test("任意損壞存檔 → compute 不拋錯、主要結果皆為有限數、等級 0–4", () => {
    fc.assert(fc.property(fc.oneof(junkState, junk), (x) => {
      const R = app.compute(x);
      for (const k of KEYS) assert.ok(fin(R[k]), `${k}=${R[k]}`);
      R.goals.forEach((g) => assert.ok(fin(g.c) && g.c >= 0 && fin(g.GT)));
      for (const k of ["rec", "level", "capL", "willL"]) assert.ok(Number.isInteger(R[k]) && R[k] >= 0 && R[k] <= 4, k);
      app.MODELS.forEach((m) => assert.ok(fin(R.lossOf(m.w))));
    }));
  });
  test("存檔缺問卷題目時不會變成積極型（舊版回歸：rec 曾為 4）", () => {
    const s = Object.assign(app.clone(app.DEFAULTS), { answers: { c1: 2 } });
    const R = app.compute(s);
    assert.ok(fin(R.cap) && fin(R.will));
    assert.equal(R.rec, app.compute(app.clone(app.DEFAULTS)).rec);
  });
  test("levelOf 遇到 NaN／Infinity 回傳最保守的 0", () => {
    for (const v of [NaN, Infinity, -Infinity, undefined]) assert.equal(app.levelOf(v), 0);
  });
});

describe("A3 輸入範圍", () => {
  test("任何數字（含負數）→ 每月應存 ≥ 0、可動用資金不超過現金", () => {
    const n = fc.double({ min: -1e9, max: 1e9, noNaN: true });
    fc.assert(fc.property(stateArb, n, n, n, n, (s, ret, yrs, cost, asg) => {
      s.annualReturn = ret; s.goals = [{ name: "x", cost, years: yrs, assigned: asg }];
      const R = app.compute(s);
      assert.ok(fin(R.goals[0].c) && R.goals[0].c >= 0);
      assert.ok(R.Lavail <= Math.max(0, app.normalize(s).a_cash) + 1e-6);
    }));
  });
});

describe("審查 review2：預備金補足與資產累積預測一致", () => {
  test("缺口有補時，補的總額 = 缺口（不多扣）；自訂投入＝自由現金流時結果與跟隨模式相同", () => {
    fc.assert(fc.property(stateArb, (s) => {
      s.projContribution = null;
      const R = app.compute(s), P = R.proj;
      // 預測期間內沒補完的話，一定是補到最後一個月；否則補的總額剛好等於缺口
      if (P.efDeducted < R.efGap - 0.01) assert.equal(P.efFillMonths, P.efMonthly > 0 && P.contribution > 0 ? P.months : 0);
      else if (R.efGap > 0 && P.efMonthly > 0) assert.ok(Math.abs(P.efDeducted - R.efGap) < 0.01, `${P.efDeducted} vs ${R.efGap}`);
      assert.ok(P.efDeducted <= R.efGap + 0.01);
      const follow = P.final;
      s.projContribution = P.contribution;
      assert.ok(Math.abs(app.compute(s).proj.final - follow) <= Math.max(1e-6, 1e-9 * Math.abs(follow)));
    }));
  });
  test("回歸：自由現金流 3,000 < 缺口/12 時只補 41,000（舊版多扣 1,000）", () => {
    const s = Object.assign(app.clone(app.DEFAULTS), { flexible: 25500 });
    const P = app.compute(s).proj;
    assert.ok(Math.abs(P.efDeducted - 41000) < 0.01, String(P.efDeducted));
    assert.equal(P.efFillMonths, 14);
  });
});
